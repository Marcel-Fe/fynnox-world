import { useCallback, useEffect, useMemo, useRef } from 'react'
import { GameShell, type Engine } from '../GameShell.tsx'
import { TempleRenderer } from './renderer.ts'
import { UNITS_PER_M, createSim, meters, tick, type Sim } from './sim.ts'

/** So lange (ms) wird nach dem Aufsetzen gewartet, ob aus dem Tippen ein Wischen nach unten wird */
const TAP_DELAY = 70
const SWIPE = 18

export function TempleScreen({ level, origin, onExit }: { level: number; origin: 'board' | 'menu'; onExit: () => void }) {
  const input = useRef({ jump: false, slide: false })
  /** Wer hält gerade Rutschen? Knopf, Finger auf der Fläche und Taste stören sich so nicht */
  const holders = useRef(new Set<string>())
  const touch = useRef<{ id: number; y: number; timer: number; used: boolean; slid: boolean } | null>(null)

  const clearInput = useCallback(() => {
    input.current = { jump: false, slide: false }
    holders.current.clear()
    clearTimeout(touch.current?.timer)
    touch.current = null
  }, [])

  const engine = useMemo<Engine<Sim>>(
    () => ({
      create: (lv, opts) => {
        clearInput()
        return createSim(lv, opts)
      },
      step: (sim, dt) => {
        tick(sim, { ...input.current, slideHeld: holders.current.size > 0 }, dt)
        input.current.jump = false
        input.current.slide = false
      },
      renderer: (canvas) => {
        const r = new TempleRenderer(canvas)
        return { resize: (w, h) => r.resize(w, h), handle: (s) => r.handle(s.events, s), render: (s, dt) => r.render(s, dt) }
      },
      clearInput,
      meters,
      startMeters: (s) => Math.floor(s.startX / UNITS_PER_M),
    }),
    [clearInput],
  )

  const jump = () => {
    input.current.jump = true
  }
  const slideDown = (who: string) => {
    input.current.slide = true
    holders.current.add(who)
  }
  const slideUp = (who: string) => {
    holders.current.delete(who)
  }

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return
      if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) jump()
      if (['ArrowDown', 'KeyS'].includes(e.code)) slideDown('key')
    }
    const up = (e: KeyboardEvent) => {
      if (['ArrowDown', 'KeyS'].includes(e.code)) slideUp('key')
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  // Spielfläche: tippen = springen, nach unten wischen (und halten) = rutschen
  const endTouch = (id: number, tap: boolean) => {
    const t = touch.current
    if (t?.id !== id) return
    touch.current = null
    clearTimeout(t.timer)
    if (tap && !t.used) jump()
    slideUp('touch')
  }
  const canvasProps = {
    onPointerDown: (e: React.PointerEvent<HTMLCanvasElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      // zweiter Finger, während der erste noch liegt: einfach springen
      if (touch.current) return jump()
      const t = { id: e.pointerId, y: e.clientY, used: false, slid: false, timer: 0 }
      t.timer = window.setTimeout(() => {
        t.used = true
        jump()
      }, TAP_DELAY)
      touch.current = t
    },
    onPointerMove: (e: React.PointerEvent<HTMLCanvasElement>) => {
      const t = touch.current
      if (t?.id !== e.pointerId || t.slid || e.clientY - t.y < SWIPE) return
      clearTimeout(t.timer)
      t.used = true
      t.slid = true
      slideDown('touch')
    },
    onPointerUp: (e: React.PointerEvent) => endTouch(e.pointerId, true),
    onPointerCancel: (e: React.PointerEvent) => endTouch(e.pointerId, false),
  }

  return (
    <GameShell
      game="temple"
      startLevel={level}
      origin={origin}
      engine={engine}
      canvasProps={canvasProps}
      startHint="Tippe SPRINGEN zum Losrennen"
      onExit={onExit}
      controls={
        <div className="temple-controls">
          <button
            className="round-btn"
            onPointerDown={(e) => {
              e.preventDefault()
              jump()
            }}
            aria-label="Springen"
          >
            <svg viewBox="0 0 64 64"><path d="M32 10 L54 36 H40 V54 H24 V36 H10 Z" fill="#fff" /></svg>
            <span>SPRINGEN</span>
          </button>
          <button
            className="round-btn"
            onPointerDown={(e) => {
              e.preventDefault()
              e.currentTarget.setPointerCapture(e.pointerId)
              slideDown('button')
            }}
            onPointerUp={() => slideUp('button')}
            onPointerCancel={() => slideUp('button')}
            onLostPointerCapture={() => slideUp('button')}
            aria-label="Rutschen"
          >
            <svg viewBox="0 0 64 64">
              <circle cx="44" cy="22" r="7" fill="#fff" />
              <path d="M12 46 L30 30 L44 36 L56 46 Z" fill="#fff" />
              <path d="M6 30 H18 M4 38 H14" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
            </svg>
            <span>RUTSCHEN</span>
          </button>
        </div>
      }
    />
  )
}
