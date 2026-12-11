import { useEffect, useRef, useState } from 'react'
import { art } from '../assets.ts'
import { sfx, vibrate } from '../audio/sfx.ts'
import type { TrapKind } from './board.ts'
import { courageHit, courageZone, needleAt } from './outcomes.ts'

const TRAP_IMG: Record<TrapKind, string> = { spikes: 'board/trap_spikes', lava: 'board/trap_lava', bridge: 'board/bridge_broken' }

/** Mut-Probe: Zeiger pendelt, im grünen Bereich tippen. */
export function CourageCheck({
  title,
  text,
  trap,
  difficulty,
  onDone,
}: {
  title: string
  text: string
  trap?: TrapKind
  difficulty: number
  onDone: (success: boolean) => void
}) {
  const zone = courageZone(difficulty)
  const start = useRef(performance.now())
  const [needle, setNeedle] = useState(0)
  const [result, setResult] = useState<boolean | null>(null)

  useEffect(() => {
    if (result !== null) return
    let raf = 0
    const loop = (now: number) => {
      setNeedle(needleAt((now - start.current) / 1000, zone.speed))
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [result, zone.speed])

  function tap() {
    if (result !== null) return
    const ok = courageHit((performance.now() - start.current) / 1000, difficulty)
    setResult(ok)
    if (ok) sfx.crystal()
    else {
      sfx.hit()
      vibrate(120)
    }
    setTimeout(() => onDone(ok), 750)
  }

  return (
    <div className="courage">
      <img className={`courage-img ${result === false ? 'shake' : ''}`} src={art(trap ? TRAP_IMG[trap] : 'fx/warning')} alt="" />
      <h2>{title}</h2>
      <p>{text}</p>
      <div className="courage-bar" aria-hidden="true">
        <div className="courage-zone" style={{ left: `${zone.start * 100}%`, width: `${(zone.end - zone.start) * 100}%` }} />
        <div className={`courage-needle ${result === true ? 'ok' : result === false ? 'bad' : ''}`} style={{ left: `${needle * 100}%` }} />
      </div>
      <button className="btn btn-red btn-big courage-btn" onPointerDown={tap} disabled={result !== null}>
        {result === null ? 'JETZT!' : result ? 'Geschafft!' : 'Daneben!'}
      </button>
    </div>
  )
}
