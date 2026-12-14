import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { art } from '../assets.ts'
import { sfx, vibrate } from '../audio/sfx.ts'
import { useGame } from '../state/store.ts'
import type { Reward } from '../state/types.ts'
import { Button, Icon, Modal, RewardList, WoodSign } from '../ui/ui.tsx'
import { GAME_INFO } from './info.ts'
import { BASE_HEARTS, LEVEL_COUNT, starsForHits, type GameId } from './levels.ts'
import { addRewards, firstClearBonus, runReward } from './reward.ts'
import { Stars } from './Stars.tsx'

export interface BaseSim {
  phase: 'ready' | 'running' | 'won' | 'caught'
  coins: number
  crystals: number
  chests: number
  hearts: number
  hits: number
  flag: boolean
  events: string[]
  boost?: number
  /** Luftvorrat 0–1, nur beim Tauchen */
  oxygen?: number
}

/** Verbindet ein Minispiel mit dem gemeinsamen Rahmen (Schleife, Anzeige, Pause, Ergebnis). */
export interface Engine<S extends BaseSim> {
  create: (level: number, opts: { hearts: number; fromFlag: boolean }) => S
  /** ein Rechenschritt; liest und leert die Eingaben */
  step: (sim: S, dt: number) => void
  renderer: (canvas: HTMLCanvasElement) => {
    resize: (w: number, h: number) => void
    handle: (sim: S) => void
    render: (sim: S, dt: number) => void
  }
  /** aufgestaute Eingaben verwerfen (nach einer Pause) */
  clearInput: () => void
  meters: (sim: S) => number
  startMeters: (sim: S) => number
}

interface Hud {
  coins: number
  crystals: number
  hearts: number
  meters: number
  phase: BaseSim['phase']
  boost: number
  /** −1 = dieses Spiel hat keine Luftanzeige */
  oxygen: number
}

interface Result {
  won: boolean
  meters: number
  stars: number
  flag: boolean
  reward: Reward
  levelUps: number
  unlockedNew: boolean
  /** Hilfsherzen im nächsten Versuch, falls gerade neu dazugekommen */
  help: number
}

const STEP = 1 / 120

const SOUND: Record<string, () => void> = {
  coin: sfx.coin,
  crystal: sfx.crystal,
  jump: sfx.jump,
  slide: sfx.slide,
  steer: sfx.steer,
  boost: sfx.boost,
  smash: sfx.smash,
  chest: sfx.chest,
  flag: sfx.crystal,
  oxygen: sfx.oxygen,
  lowair: sfx.lowair,
  current: sfx.current,
  won: sfx.win,
  hit: () => {
    sfx.hit()
    vibrate(120)
  },
  caught: () => {
    sfx.rumble()
    sfx.fail()
    vibrate([100, 60, 200])
  },
}

export function GameShell<S extends BaseSim>({
  game,
  startLevel,
  origin,
  engine,
  className = '',
  canvasProps,
  controls,
  startHint,
  onExit,
}: {
  game: GameId
  startLevel: number
  origin: 'board' | 'menu'
  engine: Engine<S>
  className?: string
  canvasProps: React.CanvasHTMLAttributes<HTMLCanvasElement>
  controls: ReactNode
  startHint: string
  onExit: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const simRef = useRef<S | null>(null)
  const halted = useRef(false)
  const helpHearts = useGame((s) => s.helpHearts)
  const [run, setRun] = useState(() => ({
    level: startLevel,
    no: 0,
    fromFlag: false,
    hearts: BASE_HEARTS + helpHearts(game, startLevel),
  }))
  const [hud, setHud] = useState<Hud>({ coins: 0, crystals: 0, hearts: run.hearts, meters: 0, phase: 'ready', boost: 0, oxygen: -1 })
  const [isPaused, setPaused] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const [result, setResult] = useState<Result | null>(null)
  const info = GAME_INFO[game]
  const def = info.levels[run.level - 1]

  /** Was bisher gesammelt ist, ohne Zielbonus */
  const lootSoFar = useCallback(
    (sim: S): Reward =>
      runReward({ won: false, meters: engine.meters(sim) - engine.startMeters(sim), coins: sim.coins, crystals: sim.crystals, chests: sim.chests }),
    [engine],
  )

  const finish = useCallback(
    (sim: S): Result => {
      const st = useGame.getState()
      const won = sim.phase === 'won'
      const meters = engine.meters(sim)
      const stars = won ? starsForHits(sim.hits, run.fromFlag) : 0
      let reward = runReward({
        won,
        meters: meters - engine.startMeters(sim),
        coins: sim.coins,
        crystals: sim.crystals,
        chests: sim.chests,
      })
      let unlockedNew = false
      let help = 0
      if (won) {
        const w = st.winLevel(game, run.level, stars, meters)
        unlockedNew = w.unlockedNew
        if (w.firstClear) reward = addRewards(reward, firstClearBonus(run.level))
      } else {
        const before = st.helpHearts(game, run.level)
        st.failLevel(game, run.level, meters)
        const after = st.helpHearts(game, run.level)
        help = after > before ? after : 0
      }
      st.setRunLoot(null)
      const levelUps = st.reward(reward)
      return { won, meters, stars, flag: sim.flag, reward, levelUps, unlockedNew, help }
    },
    [engine, game, run.level, run.fromFlag],
  )

  // Spielschleife
  useEffect(() => {
    const canvas = canvasRef.current!
    const renderer = engine.renderer(canvas)
    const sim = engine.create(run.level, { hearts: run.hearts, fromFlag: run.fromFlag })
    simRef.current = sim
    // nur beim Entwickeln: lässt den Browser-Autopiloten sehen, was kommt
    if (import.meta.env.DEV) Object.assign(window, { __sim: sim })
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
      if (!halted.current) {
        acc += dt
        while (acc >= STEP) {
          engine.step(sim, STEP)
          acc -= STEP
          for (const e of sim.events) SOUND[e]?.()
          renderer.handle(sim)
        }
        renderer.render(sim, dt)
      }
      const h: Hud = {
        coins: sim.coins,
        crystals: sim.crystals,
        hearts: sim.hearts,
        meters: engine.meters(sim),
        phase: sim.phase,
        boost: Math.ceil((sim.boost ?? 0) * 10) / 10,
        oxygen: Math.ceil((sim.oxygen ?? -1) * 50) / 50,
      }
      const key = JSON.stringify(h)
      if (key !== lastHud) {
        lastHud = key
        setHud(h)
      }
      if (!ended && (sim.phase === 'won' || sim.phase === 'caught')) {
        ended = true
        // Belohnung sofort sichern – auch wenn die App danach geschlossen wird
        const r = finish(sim)
        endTimer = window.setTimeout(() => setResult(r), r.won ? 1300 : 1000)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(endTimer)
      window.removeEventListener('resize', fit)
    }
  }, [engine, run, finish])

  const pause = useCallback(() => {
    const sim = simRef.current
    if (sim?.phase !== 'running') return
    halted.current = true
    useGame.getState().setRunLoot(lootSoFar(sim))
    setCountdown(0)
    setPaused(true)
  }, [lootSoFar])

  // Anruf, App-Wechsel, Bildschirm aus: nie unbemerkt weiterlaufen
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) pause()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') pause()
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', pause)
    window.addEventListener('blur', pause)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', pause)
      window.removeEventListener('blur', pause)
      window.removeEventListener('keydown', onKey)
    }
  }, [pause])

  // Nach der Pause kurz herunterzählen, damit man wieder bereit ist
  useEffect(() => {
    if (countdown <= 0) return
    const t = setTimeout(() => {
      if (countdown === 1) {
        engine.clearInput()
        useGame.getState().setRunLoot(null)
        halted.current = false
      }
      setCountdown(countdown - 1)
    }, 550)
    return () => clearTimeout(t)
  }, [countdown, engine])

  function resume() {
    setPaused(false)
    setCountdown(3)
  }

  function start(level: number, fromFlag = false) {
    halted.current = false
    setPaused(false)
    setCountdown(0)
    setResult(null)
    setRun((r) => ({ level, no: r.no + 1, fromFlag, hearts: BASE_HEARTS + helpHearts(game, level) }))
  }

  /** Abbruch über die Pause: Gesammeltes wird gutgeschrieben, zählt aber nicht als Fehlversuch. */
  function keepLoot() {
    const sim = simRef.current
    if (sim?.phase !== 'running') return
    useGame.getState().setRunLoot(null)
    useGame.getState().reward(lootSoFar(sim))
  }

  const progress = hud.meters / def.goalM
  const isLast = run.level === LEVEL_COUNT
  const heartSlots = Math.max(BASE_HEARTS, run.hearts)

  return (
    <div className={`temple ${className}`}>
      <canvas ref={canvasRef} className="temple-canvas" {...canvasProps} />

      <div className="temple-hud">
        <div className="hud-left">
          <div className="hud-pill"><Icon name="ui/coin" size={34} /><b>{hud.coins}</b></div>
          <div className="hud-pill"><Icon name="ui/crystal" size={34} /><b>{hud.crystals}</b></div>
        </div>
        <div className="hud-center">
          <WoodSign small>Level {run.level}</WoodSign>
          <div className="run-progress">
            <div className="run-progress-fill" style={{ width: `${progress * 100}%` }} />
            <i className="run-progress-mid" />
            <img className="run-progress-fox" src={art('ui/tab_characters')} alt="" style={{ left: `calc(${progress * 100}% - 16px)` }} />
            <img className="run-progress-flag" src={art('fx/flag')} alt="" />
          </div>
          <div className="hud-meters">{hud.meters} / {def.goalM} m</div>
          <div className="hearts" aria-label={`${hud.hearts} Leben`}>
            {Array.from({ length: heartSlots }, (_, i) => (
              <span key={i} className={`heart ${i < hud.hearts ? 'full' : ''}`}>♥</span>
            ))}
          </div>
          {hud.boost > 0 && (
            <div className="boost-bar"><div style={{ width: `${(hud.boost / 3) * 100}%` }} /><b>BOOST!</b></div>
          )}
          {hud.oxygen >= 0 && (
            <div className={`air-bar ${hud.oxygen < 0.25 ? 'low' : ''}`} role="img" aria-label={`Luft ${Math.round(hud.oxygen * 100)} Prozent`}>
              <img src={art('dive/oxygen')} alt="" />
              <div className="air-track">
                <div style={{ width: `${hud.oxygen * 100}%` }} />
                <b>{hud.oxygen < 0.25 ? 'Hol Luft!' : 'Luft'}</b>
              </div>
            </div>
          )}
        </div>
        <button className="hud-pause" onClick={pause} aria-label="Pause">
          <img src={art('ui/btn_pause')} alt="" />
        </button>
      </div>

      {hud.phase === 'ready' && !result && (
        <div className="temple-ready">
          <div className="ready-card">
            <b>{run.fromFlag ? 'Weiter ab der Fahne' : def.name}</b>
            <span>{def.tip}</span>
            {run.hearts > BASE_HEARTS && <span className="ready-help">♥ Hilfe: Du startest mit {run.hearts} Herzen!</span>}
            <span className="ready-hint">{startHint}</span>
          </div>
        </div>
      )}

      {countdown > 0 && <div className="countdown" key={countdown}>{countdown}</div>}

      {controls}

      {isPaused && (
        <Modal>
          <h2>Pause</h2>
          <p>Gesammelt: {hud.coins} Münzen, {hud.crystals} Kristalle – das behältst du auch beim Aufhören.</p>
          <div className="modal-actions">
            <Button onClick={resume} big>Weiterspielen</Button>
            <Button variant="blue" onClick={() => { keepLoot(); start(run.level) }}>Level neu starten</Button>
            <Button variant="ghost" onClick={() => { keepLoot(); onExit() }}>Aufhören</Button>
          </div>
        </Modal>
      )}

      {result && (
        <Modal>
          <img className="result-fox" src={art(result.won ? info.winImg : 'fynnox/idle_34')} alt="" />
          <h2>{result.won ? (isLast ? 'Finale geschafft!' : `Level ${run.level} geschafft!`) : 'Fast!'}</h2>
          {result.won && <Stars n={result.stars} big />}
          <p>
            {!result.won
              ? `Du bist ${result.meters} von ${def.goalM} m weit gekommen. Alles Gesammelte gehört dir.`
              : result.stars === 3
                ? 'Perfekt – kein einziger Treffer!'
                : 'Im Ziel! 3 Sterne gibt es, wenn du das ganze Level ohne Treffer schaffst.'}
          </p>
          {result.unlockedNew && <p className="level-up">Neu offen: Level {run.level + 1} – {info.levels[run.level].name}</p>}
          {result.help > 0 && <p className="level-up">♥ Beim nächsten Versuch hilft dir ein Extra-Herz!</p>}
          <RewardList reward={result.reward} />
          {result.levelUps > 0 && <p className="level-up">Fynnox steigt auf! Energie ist voll, dazu gibt es Kristalle.</p>}
          <div className="modal-actions">
            {result.won && !isLast && <Button big onClick={() => start(run.level + 1)}>Nächstes Level</Button>}
            {!result.won && result.flag && <Button big onClick={() => start(run.level, true)}>Ab der Fahne weiter</Button>}
            {!result.won && (
              <Button big={!result.flag} variant={result.flag ? 'blue' : 'green'} onClick={() => start(run.level)}>
                {result.flag ? 'Von vorn' : 'Nochmal'}
              </Button>
            )}
            {result.won && result.stars < 3 && <Button variant="blue" onClick={() => start(run.level)}>Nochmal für 3 Sterne</Button>}
            <Button variant={result.won && isLast ? 'green' : 'ghost'} onClick={onExit}>
              {origin === 'board' ? 'Zurück zur Weltkarte' : 'Zur Level-Auswahl'}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
