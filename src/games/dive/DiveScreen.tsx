import { useCallback, useEffect, useMemo, useRef } from 'react'
import { GameShell, type Engine } from '../GameShell.tsx'
import { DiveRenderer } from './renderer.ts'
import { HALF_WIDTH, createDive, diveMeters, tickDive, type DiveSim } from './sim.ts'

/** So lange (Sekunden) schwimmt Fynnox nach dem Loslassen noch zur angetippten Stelle */
const COAST = 0.6
const KEYS: Record<string, -1 | 1> = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }

export function DiveScreen({ level, origin, onExit }: { level: number; origin: 'board' | 'menu'; onExit: () => void }) {
  /** Was gerade gehalten wird, je Finger und Taste einzeln; das zuletzt Gedrückte gilt */
  const held = useRef(new Map<string, -1 | 1>())
  /** Finger im Bild: Fynnox schwimmt unter den Finger */
  const fingers = useRef(new Map<number, number>())
  const coast = useRef<{ x: number; left: number } | null>(null)

  const releaseAll = useCallback(() => {
    held.current.clear()
    fingers.current.clear()
    coast.current = null
  }, [])

  const engine = useMemo<Engine<DiveSim>>(
    () => ({
      create: (lv, opts) => {
        releaseAll()
        return createDive(lv, opts)
      },
      step: (sim, dt) => {
        const steer = [...held.current.values()].at(-1) ?? 0
        const c = coast.current
        if (c && ((c.left -= dt) <= 0 || Math.abs(c.x - sim.x) < 0.1)) coast.current = null
        const target = [...fingers.current.values()].at(-1) ?? coast.current?.x ?? null
        tickDive(sim, { steer, target }, dt)
      },
      renderer: (canvas) => {
        const r = new DiveRenderer(canvas)
        return { resize: (w, h) => r.resize(w, h), handle: (s) => r.handle(s), render: (s, dt) => r.render(s, dt) }
      },
      // Wer nach der Pause beim Herunterzählen schon drückt, darf weiter drücken:
      // Gehaltenes bleibt, nur das Nachschwimmen fällt weg
      clearInput: () => {
        coast.current = null
      },
      meters: diveMeters,
      startMeters: (s) => Math.floor(s.startY),
    }),
    [releaseAll],
  )

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const dir = KEYS[e.code]
      if (!dir || e.repeat) return
      coast.current = null
      held.current.set(e.code, dir)
    }
    const up = (e: KeyboardEvent) => {
      held.current.delete(e.code)
    }
    // Beim App-Wechsel kommt das Loslassen nie an
    const onHide = () => {
      if (document.hidden) releaseAll()
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', releaseAll)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', releaseAll)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [releaseAll])

  const toX = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return ((e.clientX - r.left) / r.width) * HALF_WIDTH * 2 - HALF_WIDTH
  }
  const lift = (e: React.PointerEvent) => {
    const x = fingers.current.get(e.pointerId)
    if (x === undefined) return
    fingers.current.delete(e.pointerId)
    if (fingers.current.size === 0) coast.current = { x, left: COAST }
  }
  const canvasProps = {
    onPointerDown: (e: React.PointerEvent<HTMLCanvasElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      coast.current = null
      fingers.current.set(e.pointerId, toX(e))
    },
    onPointerMove: (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, toX(e))
    },
    onPointerUp: lift,
    onPointerCancel: lift,
    onLostPointerCapture: lift,
  }

  const button = (dir: -1 | 1, label: string) => {
    const release = (e: React.PointerEvent) => {
      held.current.delete(`p${e.pointerId}`)
    }
    return (
      <button
        className="round-btn"
        onPointerDown={(e) => {
          e.preventDefault()
          e.currentTarget.setPointerCapture(e.pointerId)
          coast.current = null
          held.current.set(`p${e.pointerId}`, dir)
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        aria-label={label}
      >
        <svg viewBox="0 0 64 64">
          <path d="M32 10 L54 36 H40 V54 H24 V36 H10 Z" fill="#fff" transform={`rotate(${dir * 90} 32 32)`} />
        </svg>
        <span>{label.toUpperCase()}</span>
      </button>
    )
  }

  return (
    <GameShell
      game="dive"
      startLevel={level}
      origin={origin}
      engine={engine}
      className="dive-game"
      canvasProps={canvasProps}
      startHint="Drücke einen Pfeil oder tippe ins Wasser – los geht's!"
      onExit={onExit}
      controls={
        <div className="temple-controls">
          {button(-1, 'Links')}
          {button(1, 'Rechts')}
        </div>
      }
    />
  )
}
