import { useCallback, useEffect, useMemo, useRef } from 'react'
import { GameShell, type Engine } from '../GameShell.tsx'
import { HoverRenderer } from './renderer.ts'
import { createHover, hoverMeters, tickHover, type HoverSim, type Input } from './sim.ts'

const SWIPE = 22
type Move = keyof Input

export function HoverScreen({ level, origin, onExit }: { level: number; origin: 'board' | 'menu'; onExit: () => void }) {
  // Warteschlange statt Schalter: zwei schnelle Wischer nach rechts = zwei Spuren
  const queue = useRef<Move[]>([])
  /** je Finger eine eigene Geste */
  const touches = useRef(new Map<number, { x: number; y: number; used: boolean }>())

  const clearInput = useCallback(() => {
    queue.current = []
    touches.current.clear()
  }, [])

  const engine = useMemo<Engine<HoverSim>>(
    () => ({
      create: (lv, opts) => {
        clearInput()
        return createHover(lv, opts)
      },
      step: (sim, dt) => {
        const m = queue.current.shift()
        tickHover(sim, { left: m === 'left', right: m === 'right', jump: m === 'jump' }, dt)
      },
      renderer: (canvas) => {
        const r = new HoverRenderer(canvas)
        return { resize: (w, h) => r.resize(w, h), handle: (s) => r.handle(s), render: (s, dt) => r.render(s, dt) }
      },
      clearInput,
      meters: hoverMeters,
      startMeters: (s) => Math.floor(s.startZ),
    }),
    [clearInput],
  )

  const go = (m: Move) => {
    queue.current.push(m)
  }

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return
      if (['ArrowLeft', 'KeyA'].includes(e.code)) go('left')
      if (['ArrowRight', 'KeyD'].includes(e.code)) go('right')
      if (['ArrowUp', 'KeyW', 'Space'].includes(e.code)) go('jump')
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  }, [])

  // Wischen löst aus, sobald die Richtung klar ist; Tippen = links / Mitte springt / rechts
  const canvasProps = {
    onPointerDown: (e: React.PointerEvent<HTMLCanvasElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY, used: false })
    },
    onPointerMove: (e: React.PointerEvent<HTMLCanvasElement>) => {
      const t = touches.current.get(e.pointerId)
      if (!t || t.used) return
      const dx = e.clientX - t.x
      const dy = e.clientY - t.y
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return
      t.used = true
      if (Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 'left' : 'right')
      else if (dy < 0) go('jump')
    },
    onPointerUp: (e: React.PointerEvent<HTMLCanvasElement>) => {
      const t = touches.current.get(e.pointerId)
      touches.current.delete(e.pointerId)
      if (!t || t.used) return
      const r = e.currentTarget.getBoundingClientRect()
      const share = (e.clientX - r.left) / r.width
      go(share < 0.34 ? 'left' : share > 0.66 ? 'right' : 'jump')
    },
    onPointerCancel: (e: React.PointerEvent) => {
      touches.current.delete(e.pointerId)
    },
  }

  const button = (m: Move, label: string, turn: number) => (
    <button
      className="round-btn"
      onPointerDown={(e) => {
        e.preventDefault()
        go(m)
      }}
      aria-label={label}
    >
      <svg viewBox="0 0 64 64">
        <path d="M32 10 L54 36 H40 V54 H24 V36 H10 Z" fill="#fff" transform={`rotate(${turn} 32 32)`} />
      </svg>
      <span>{label.toUpperCase()}</span>
    </button>
  )

  return (
    <GameShell
      game="hover"
      startLevel={level}
      origin={origin}
      engine={engine}
      className="hover-game"
      canvasProps={canvasProps}
      startHint="Wische oder tippe auf einen Pfeil zum Losfahren"
      onExit={onExit}
      controls={
        <div className="temple-controls three">
          {button('left', 'Links', -90)}
          {button('jump', 'Springen', 0)}
          {button('right', 'Rechts', 90)}
        </div>
      }
    />
  )
}
