import { useEffect, useRef, useState } from 'react'
import { art } from '../../assets.ts'
import { sfx, vibrate } from '../../audio/sfx.ts'
import { useGame } from '../../state/store.ts'
import type { Reward } from '../../state/types.ts'
import { Button, Icon, Modal, RewardList, WoodSign } from '../../ui/ui.tsx'
import { TempleRenderer } from './renderer.ts'
import { GOAL_M, createSim, meters, runReward, tick, type Sim } from './sim.ts'

export interface TempleResult {
  won: boolean
  meters: number
  reward: Reward
  levelUps: number
}

interface Hud {
  coins: number
  crystals: number
  hearts: number
  meters: number
  phase: Sim['phase']
}

const STEP = 1 / 120

export function TempleScreen({ origin, onExit }: { origin: 'board' | 'menu'; onExit: (r: TempleResult | null) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const simRef = useRef<Sim>(createSim(Date.now() % 100000))
  const input = useRef({ jump: false, slide: false })
  const paused = useRef(false)
  const [hud, setHud] = useState<Hud>({ coins: 0, crystals: 0, hearts: 3, meters: 0, phase: 'ready' })
  const [isPaused, setPaused] = useState(false)
  const [result, setResult] = useState<TempleResult | null>(null)
  const [attempt, setAttempt] = useState(0)
  const reward = useGame((s) => s.reward)
  const recordTemple = useGame((s) => s.recordTemple)
  const best = useGame((s) => s.stats.templeBest)

  // Spielschleife
  useEffect(() => {
    const canvas = canvasRef.current!
    const renderer = new TempleRenderer(canvas)
    const sim = (simRef.current = createSim((Date.now() + attempt * 977) % 100000))
    const fit = () => renderer.resize(canvas.clientWidth, canvas.clientHeight)
    fit()
    window.addEventListener('resize', fit)
    let raf = 0
    let last = performance.now()
    let acc = 0
    let ended = false
    let endTimer = 0
    let lastHud = ''

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!paused.current) {
        acc += dt
        while (acc >= STEP) {
          tick(sim, input.current, STEP)
          input.current = { jump: false, slide: false }
          acc -= STEP
          for (const e of sim.events) {
            if (e === 'coin') sfx.coin()
            if (e === 'crystal') sfx.crystal()
            if (e === 'jump') sfx.jump()
            if (e === 'slide') sfx.slide()
            if (e === 'chest') sfx.chest()
            if (e === 'flag') sfx.crystal()
            if (e === 'hit') {
              sfx.hit()
              vibrate(120)
            }
            if (e === 'won') sfx.win()
            if (e === 'caught') {
              sfx.rumble()
              sfx.fail()
              vibrate([100, 60, 200])
            }
          }
          renderer.handle(sim.events, sim)
        }
        renderer.render(sim, dt)
      }
      const h: Hud = { coins: sim.coins, crystals: sim.crystals, hearts: sim.hearts, meters: meters(sim), phase: sim.phase }
      const key = JSON.stringify(h)
      if (key !== lastHud) {
        lastHud = key
        setHud(h)
      }
      if (!ended && (sim.phase === 'won' || sim.phase === 'caught')) {
        ended = true
        // Belohnung sofort sichern – auch wenn die App danach geschlossen wird
        const r = runReward(sim)
        const levelUps = reward(r)
        recordTemple(meters(sim))
        endTimer = window.setTimeout(() => setResult({ won: sim.phase === 'won', meters: meters(sim), reward: r, levelUps }), 1300)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(endTimer)
      window.removeEventListener('resize', fit)
    }
  }, [attempt, reward, recordTemple])

  // Tastatur
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) input.current.jump = true
      if (['ArrowDown', 'KeyS'].includes(e.code)) input.current.slide = true
      if (e.code === 'Escape') togglePause()
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  })

  // Wischen / Tippen auf die Spielfläche
  const touch = useRef<{ x: number; y: number } | null>(null)
  const onPointerDown = (e: React.PointerEvent) => {
    touch.current = { x: e.clientX, y: e.clientY }
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const t = touch.current
    touch.current = null
    if (!t) return
    const dy = e.clientY - t.y
    if (dy > 40) input.current.slide = true
    else input.current.jump = true
  }

  function togglePause() {
    if (simRef.current.phase !== 'running') return
    paused.current = !paused.current
    setPaused(paused.current)
  }

  function restart() {
    paused.current = false
    setPaused(false)
    setResult(null)
    setAttempt((a) => a + 1)
  }

  function quit() {
    // Aufgeben: Gesammeltes wird trotzdem gutgeschrieben
    const sim = simRef.current
    if (sim.phase === 'running' || sim.phase === 'ready') {
      const r = runReward({ ...sim, phase: 'caught' })
      const levelUps = sim.phase === 'running' ? reward(r) : 0
      if (sim.phase === 'running') recordTemple(meters(sim))
      onExit(sim.phase === 'running' ? { won: false, meters: meters(sim), reward: r, levelUps } : null)
      return
    }
    onExit(result)
  }

  const progress = hud.meters / GOAL_M

  return (
    <div className="temple">
      <canvas ref={canvasRef} className="temple-canvas" onPointerDown={onPointerDown} onPointerUp={onPointerUp} />

      <div className="temple-hud">
        <div className="hud-left">
          <div className="hud-pill"><Icon name="ui/coin" size={34} /><b>{hud.coins}</b></div>
          <div className="hud-pill"><Icon name="ui/crystal" size={34} /><b>{hud.crystals}</b></div>
        </div>
        <div className="hud-center">
          <WoodSign small>Tempel-Flucht</WoodSign>
          <div className="run-progress">
            <div className="run-progress-fill" style={{ width: `${progress * 100}%` }} />
            <img className="run-progress-fox" src={art('ui/tab_characters')} alt="" style={{ left: `calc(${progress * 100}% - 16px)` }} />
            <img className="run-progress-flag" src={art('fx/flag')} alt="" />
          </div>
          <div className="hud-meters">{hud.meters} m</div>
          <div className="hearts" aria-label={`${hud.hearts} Leben`}>
            {[0, 1, 2].map((i) => (
              <span key={i} className={`heart ${i < hud.hearts ? 'full' : ''}`}>♥</span>
            ))}
          </div>
        </div>
        <button className="hud-pause" onClick={togglePause} aria-label="Pause">
          <img src={art('ui/btn_pause')} alt="" />
        </button>
      </div>

      {hud.phase === 'ready' && (
        <div className="temple-ready">
          <div className="ready-card">
            <b>Der Felsen rollt!</b>
            <span>Spring über Stacheln, Kisten und Lücken. Unter Schranken rutschst du durch.</span>
            <span className="ready-hint">Tippe SPRINGEN zum Losrennen</span>
          </div>
        </div>
      )}

      <div className="temple-controls">
        <button
          className="round-btn"
          onPointerDown={(e) => {
            e.preventDefault()
            input.current.jump = true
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
            input.current.slide = true
          }}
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

      {isPaused && (
        <Modal>
          <h2>Pause</h2>
          <p>Gesammelt: {hud.coins} Münzen, {hud.crystals} Kristalle – das behältst du auch beim Aufhören.</p>
          <div className="modal-actions">
            <Button onClick={togglePause} big>Weiter rennen</Button>
            <Button variant="ghost" onClick={quit}>Aufhören</Button>
          </div>
        </Modal>
      )}

      {result && (
        <Modal>
          <img className="result-fox" src={art(result.won ? 'fynnox/celebrate' : 'fynnox/idle_34')} alt="" />
          <h2>{result.won ? 'Geschafft!' : 'Erwischt!'}</h2>
          <p>
            {result.won
              ? `Du bist dem Felsen ${result.meters} m davongerannt!`
              : `${result.meters} m weit gekommen. Alles Gesammelte darfst du behalten!`}
            {result.meters >= best && result.meters > 0 ? ' Neuer Rekord!' : ''}
          </p>
          <RewardList reward={result.reward} />
          {result.levelUps > 0 && <p className="level-up">Level-Aufstieg! Energie aufgefüllt + Kristalle als Geschenk.</p>}
          <div className="modal-actions">
            <Button big onClick={() => onExit(result)}>{origin === 'board' ? 'Zurück zur Weltkarte' : 'Fertig'}</Button>
            <Button variant="blue" onClick={restart}>Nochmal</Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
