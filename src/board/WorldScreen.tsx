import { useCallback, useEffect, useRef, useState } from 'react'
import { art } from '../assets.ts'
import { sfx, vibrate } from '../audio/sfx.ts'
import { ENERGY_MAX, journeyDone, msUntilNextEnergy } from '../state/logic.ts'
import { GAME_INFO } from '../games/info.ts'
import { LEVEL_COUNT, nextLevel } from '../games/levels.ts'
import { useGame } from '../state/store.ts'
import type { Reward } from '../state/types.ts'
import { TopBar } from '../ui/TopBar.tsx'
import { Button, Icon, Modal, RewardList } from '../ui/ui.tsx'
import { FIELDS, FIELD_LABEL, REGIONS, moveBack, moveForward, movePath, regionFields, regionIndex, type MinigameId } from './board.ts'
import { CourageCheck } from './CourageCheck.tsx'
import { BAND_H, FIELD_POS, MAP_H, MAP_W, TOP_PAD, bandBottom, type Pt } from './layout.ts'
import { MapDecor, MapTerrain, nodeImage, nodeStyle, posStyle } from './MapArt.tsx'
import { goalReward, resolveField, type Outcome } from './outcomes.ts'

type Busy = 'idle' | 'rolling' | 'moving' | 'modal'

const HOP_MS = 330

export function WorldScreen({ onPlay, onAdventure }: { onPlay: (game: MinigameId) => void; onAdventure: () => void }) {
  // Der Spielstand kennt das Zielfeld sofort, gezeigt wird Fynnox unterwegs Feld für Feld
  const [pos, setPos] = useState(() => useGame.getState().boardPosition)
  const regionProgress = useGame((s) => s.regionProgress)
  const energy = useGame((s) => s.energy)
  const game = useGame
  const [busy, setBusy] = useState<Busy>(() => (useGame.getState().pending ? 'modal' : 'idle'))
  const [fox, setFox] = useState<Pt>(FIELD_POS[pos])
  const [hop, setHop] = useState(false)
  const [dice, setDice] = useState<{ face: number; final: boolean } | null>(null)
  // Offene Feldwirkung vom letzten Mal (App geschlossen, Reiter gewechselt) wird nachgeholt
  const [outcome, setOutcome] = useState<Outcome | null>(() => useGame.getState().pending)
  const [levelUp, setLevelUp] = useState(0)
  const [intro, setIntro] = useState<number | null>(null)
  const [finale, setFinale] = useState(false)
  const [noEnergy, setNoEnergy] = useState(false)
  const [goals, setGoals] = useState(false)
  const freeRoll = useGame((s) => s.freeRoll)
  const allDone = useGame(journeyDone)
  const journey = useGame((s) => s.journey)
  const scrollRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<HTMLDivElement>(null)

  const focus = useCallback((p: Pt, smooth = true) => {
    const el = scrollRef.current
    const map = mapRef.current
    if (!el || !map) return
    const y = (p.y / MAP_H) * map.clientHeight
    el.scrollTo({ top: y - el.clientHeight * 0.58, behavior: smooth ? 'smooth' : 'auto' })
  }, [])

  useEffect(() => {
    focus(FIELD_POS[useGame.getState().boardPosition], false)
  }, [focus])

  // Energie-Uhr
  useEffect(() => {
    const t = setInterval(() => useGame.getState().tickEnergy(), 1000)
    return () => clearInterval(t)
  }, [])

  async function walk(path: number[]) {
    for (const i of path) {
      setHop(true)
      setFox(FIELD_POS[i])
      focus(FIELD_POS[i])
      sfx.step()
      await wait(HOP_MS)
      setHop(false)
      setPos(i)
      await wait(40)
    }
  }

  async function roll() {
    if (busy !== 'idle') return
    if (allDone) {
      beginJourney()
      return
    }
    if (!freeRoll && !game.getState().spendRoll()) {
      setNoEnergy(true)
      return
    }
    game.getState().setFreeRoll(false)
    setBusy('rolling')
    sfx.dice()
    vibrate(30)
    const result = 1 + Math.floor(Math.random() * 6)
    const path = movePath(game.getState().boardPosition, result)
    const o = landOn(path[path.length - 1] ?? game.getState().boardPosition)
    for (let i = 0; i < 9; i++) {
      setDice({ face: 1 + Math.floor(Math.random() * 6), final: false })
      await wait(85)
    }
    setDice({ face: result, final: true })
    await wait(650)
    setDice(null)
    setBusy('moving')
    await walk(path)
    show(o)
  }

  /** Feld betreten: Position und Wirkung sofort sichern, damit nichts verloren geht */
  function landOn(target: number): Outcome | null {
    const o = resolveField(FIELDS[target], Math.random)
    const open = o.kind === 'none' ? null : o
    game.getState().land(target, open)
    return open
  }

  function show(o: Outcome | null) {
    if (o?.kind === 'reward' && o.icon === 'chest') sfx.chest()
    setOutcome(o)
    setBusy(o ? 'modal' : 'idle')
  }

  function beginJourney() {
    game.getState().newJourney()
    setPos(0)
    setFox(FIELD_POS[0])
    focus(FIELD_POS[0])
    sfx.win()
  }

  function give(r: Reward) {
    const ups = game.getState().reward(r)
    if (ups > 0) {
      setLevelUp(ups)
      sfx.win()
    }
  }

  function closeOutcome() {
    game.getState().land(game.getState().boardPosition, null)
    show(null)
  }

  /** Durch ein Ereignis versetzt. Vorwärts zählt das neue Feld (auch das Ziel!), rückwärts nicht. */
  async function moveBy(steps: number) {
    const from = game.getState().boardPosition
    const target = steps > 0 ? moveForward(from, steps) : moveBack(from, -steps)
    setOutcome(null)
    setBusy('moving')
    let o: Outcome | null = null
    if (target > from) o = landOn(target)
    else game.getState().land(target, null)
    const path: number[] = []
    const dir = target > from ? 1 : -1
    for (let i = from + dir; dir > 0 ? i <= target : i >= target; i += dir) path.push(i)
    await walk(path)
    show(o)
  }

  const region = REGIONS.find((r) => r.id === FIELDS[pos].region)!
  const rFields = regionFields(region.id)
  const stepInRegion = rFields.findIndex((f) => f.index === pos) + 1

  return (
    <div className="world">
      <TopBar />
      <div className="map-scroll" ref={scrollRef}>
        <div className="map" ref={mapRef} style={{ aspectRatio: `${MAP_W} / ${MAP_H}` }}>
          <MapTerrain />
          <MapDecor />

          {REGIONS.map((r, i) => {
            const first = regionFields(r.id)[0].index
            const label = FIELD_POS[first]
            return (
              <div
                key={r.id}
                className={`region-label ${regionProgress[r.id].completed ? 'done' : ''}`}
                style={{ ...posStyle({ x: label.x < MAP_W / 2 ? 300 : 100, y: label.y - 40 }, 170), ['--accent' as string]: r.accent }}
              >
                <img src={art(`regions/${r.id}`)} alt="" />
                <span>{r.name}</span>
                {regionProgress[r.id].completed && <b className="check">✓</b>}
                <i className="sr-only">Region {i + 1}</i>
              </div>
            )
          })}

          {FIELDS.map((f) => (
            <div key={f.index} className={`node node-${f.type} ${f.index === pos ? 'current' : ''}`} style={nodeStyle(f.index, f.type === 'trap' ? 70 : 58)}>
              {f.type === 'minigame' ? (
                <div className="node-game">
                  <img src={art('board/node_normal')} alt="" />
                  <img className="node-game-thumb" src={art(GAME_INFO[f.game ?? 'temple'].img)} alt="" />
                </div>
              ) : (
                <img src={art(nodeImage(f))} alt="" draggable={false} />
              )}
              <span className="sr-only">{FIELD_LABEL[f.type]}</span>
            </div>
          ))}

          {/* gesperrte Regionen: Nebel + Schloss */}
          {REGIONS.map((r, i) =>
            regionProgress[r.id].unlocked ? null : (
              <div key={`lock-${r.id}`} className="fog" style={fogStyle(i)}>
                <div className="fog-card">
                  <span className="lock">🔒</span>
                  <b>{r.name}</b>
                  <small>Erreiche das Ziel von {REGIONS[i - 1]?.name}</small>
                </div>
              </div>
            ),
          )}

          <div className={`fox-token ${hop ? 'hop' : ''}`} style={{ ...posStyle(fox, 64), transitionDuration: `${HOP_MS}ms` }}>
            <img src={art('fynnox/idle_front')} alt="Fynnox" />
          </div>
        </div>
      </div>

      <div className="world-bottom">
        <button className="side-btn" disabled={busy !== 'idle'} onClick={() => setGoals(true)}>
          <Icon name="ui/scroll" size={44} />
          <span>Ziele</span>
        </button>
        <button className={`dice-btn ${busy !== 'idle' ? 'busy' : ''} ${freeRoll ? 'free' : ''}`} onClick={roll} disabled={busy !== 'idle'}>
          <img src={art('ui/btn_dice')} alt="" />
          <span>{allDone ? 'NEUE REISE' : freeRoll ? 'GRATIS!' : 'WÜRFELN'}</span>
          {!freeRoll && !allDone && <small><Icon name="ui/energy" size={16} />1</small>}
        </button>
        <button className="side-btn" onClick={() => focus(FIELD_POS[pos])}>
          <Icon name="ui/map" size={44} />
          <span>Fynnox</span>
        </button>
      </div>

      {dice && (
        <div className="dice-overlay">
          <div className={`die ${dice.final ? 'final' : 'tumble'}`}>
            <DieFace n={dice.face} />
          </div>
          {dice.final && <div className="dice-result">{dice.face}!</div>}
        </div>
      )}

      {outcome && levelUp === 0 && (
        <OutcomeModal
          outcome={outcome}
          regionName={region.name}
          regionIdx={regionIndex(region.id)}
          onReward={(r) => {
            closeOutcome()
            give(r)
          }}
          onMove={(steps) => void moveBy(steps)}
          onBonus={(r) => {
            closeOutcome()
            give(r)
            game.getState().setFreeRoll(true)
          }}
          onGame={(g) => {
            closeOutcome()
            onPlay(g)
          }}
          onLater={closeOutcome}
          onGoal={() => {
            const idx = regionIndex(region.id)
            game.getState().finishRegion(region.id)
            closeOutcome()
            give(goalReward(idx))
            if (REGIONS[idx + 1]) setIntro(idx + 1)
            else setFinale(true)
          }}
        />
      )}

      {finale && levelUp === 0 && (
        <Modal>
          <img className="result-fox" src={art('fynnox/celebrate')} alt="" />
          <h2>Alle 7 Regionen geschafft!</h2>
          <p>Du hast die ganze Welt bereist. Auf deiner {journey + 1}. Weltreise bleiben alle Wege offen – und an jedem Ziel wartet wieder eine Truhe.</p>
          <div className="modal-actions">
            <Button big onClick={() => { setFinale(false); beginJourney() }}>Neue Weltreise starten</Button>
            <Button variant="ghost" onClick={() => setFinale(false)}>Später</Button>
          </div>
        </Modal>
      )}

      {intro !== null && levelUp === 0 && (
        <Modal onClose={() => setIntro(null)}>
          <img className="region-art" src={art(`regions/${REGIONS[intro].id}`)} alt="" />
          <h2>Neue Region: {REGIONS[intro].name}</h2>
          <p>{REGIONS[intro].tagline}</p>
          <div className="modal-actions">
            <Button big onClick={() => setIntro(null)}>Los geht's!</Button>
          </div>
        </Modal>
      )}

      {levelUp > 0 && (
        <Modal onClose={() => setLevelUp(0)}>
          <img className="result-fox" src={art('fynnox/celebrate')} alt="" />
          <h2>Level {game.getState().playerLevel}!</h2>
          <p>Energie ist wieder voll, dazu gibt's {10 * levelUp} Kristalle.</p>
          <div className="modal-actions"><Button big onClick={() => setLevelUp(0)}>Super!</Button></div>
        </Modal>
      )}

      {noEnergy && (
        <Modal onClose={() => setNoEnergy(false)}>
          <Icon name="ui/energy" size={72} />
          <h2>Kurz verschnaufen</h2>
          <p>
            Deine Energie ist leer ({energy}/{ENERGY_MAX}). Nächste Energie in {fmt(msUntilNextEnergy(game.getState(), Date.now()))}.
            Jedes geschaffte Abenteuer schenkt dir +1 Energie.
          </p>
          <div className="modal-actions">
            <Button big onClick={() => { setNoEnergy(false); onAdventure() }}>Zu den Abenteuern</Button>
            <Button variant="ghost" onClick={() => setNoEnergy(false)}>Okay</Button>
          </div>
        </Modal>
      )}

      {goals && (
        <Modal onClose={() => setGoals(false)} wide>
          <h2>{journey > 1 ? `Deine ${journey}. Weltreise` : 'Deine Reise'}</h2>
          <p>Aktuell: <b>{region.name}</b> – Feld {stepInRegion} von {rFields.length}</p>
          <ul className="goal-list">
            {REGIONS.map((r) => (
              <li key={r.id} className={regionProgress[r.id].completed ? 'done' : regionProgress[r.id].unlocked ? 'open' : 'locked'}>
                <img src={art(`regions/${r.id}`)} alt="" />
                <span>{r.name}</span>
                <b>{regionProgress[r.id].completed ? '✓ geschafft' : regionProgress[r.id].unlocked ? 'unterwegs' : '🔒'}</b>
              </li>
            ))}
          </ul>
          <div className="modal-actions"><Button onClick={() => setGoals(false)}>Schließen</Button></div>
        </Modal>
      )}
    </div>
  )
}

function OutcomeModal({
  outcome,
  regionName,
  regionIdx,
  onReward,
  onMove,
  onBonus,
  onGame,
  onLater,
  onGoal,
}: {
  outcome: Outcome
  regionName: string
  regionIdx: number
  onReward: (r: Reward) => void
  onMove: (steps: number) => void
  onBonus: (r: Reward) => void
  onGame: (g: MinigameId) => void
  onLater: () => void
  onGoal: () => void
}) {
  const [courageDone, setCourageDone] = useState<boolean | null>(null)
  const gameLevel = useGame((s) => s.games)

  if (outcome.kind === 'reward') {
    const icon = { coin: 'ui/coin', chest: 'fx/chest_reward', crystal: 'fx/crystal', star: 'ui/star' }[outcome.icon]
    return (
      <Modal>
        <img className="outcome-icon pop" src={art(icon)} alt="" />
        <h2>{outcome.title}</h2>
        <p>{outcome.text}</p>
        <RewardList reward={outcome.reward} />
        <div className="modal-actions"><Button big onClick={() => onReward(outcome.reward)}>Einsammeln</Button></div>
      </Modal>
    )
  }
  if (outcome.kind === 'event') {
    const c = outcome.card
    const icon = { gift: 'ui/gift', crystal: 'fx/crystal', map: 'ui/map', energy: 'ui/energy', wind: 'ui/star', mud: 'ui/warning', bridge: 'board/bridge_wood' }[c.icon]
    return (
      <Modal>
        <div className="event-card">
          <img className="outcome-icon pop" src={art(icon)} alt="" />
          <h2>{c.title}</h2>
          <p>{c.text}</p>
          {c.reward && <RewardList reward={c.reward} />}
        </div>
        <div className="modal-actions">
          <Button big onClick={() => (c.move ? onMove(c.move) : onReward(c.reward ?? {}))}>
            {c.move ? (c.move > 0 ? `${c.move} Felder vor` : 'Na gut') : 'Einsammeln'}
          </Button>
        </div>
      </Modal>
    )
  }
  if (outcome.kind === 'courage') {
    if (courageDone === null) {
      return (
        <Modal>
          <CourageCheck title={outcome.title} text={outcome.text} trap={outcome.trap} difficulty={outcome.difficulty} onDone={setCourageDone} />
        </Modal>
      )
    }
    return (
      <Modal>
        <img className="result-fox" src={art(courageDone ? 'fynnox/jump_happy' : 'fynnox/jump_land')} alt="" />
        <h2>{courageDone ? 'Mutig geschafft!' : 'Uff, knapp daneben!'}</h2>
        <p>{courageDone ? 'Fynnox ist sicher drüber.' : `Kein Problem – du gehst ${outcome.failBack} ${outcome.failBack === 1 ? 'Feld' : 'Felder'} zurück und versuchst es gleich nochmal.`}</p>
        {courageDone && <RewardList reward={outcome.win} />}
        <div className="modal-actions">
          <Button big onClick={() => (courageDone ? onReward(outcome.win) : onMove(-outcome.failBack))}>Weiter</Button>
        </div>
      </Modal>
    )
  }
  if (outcome.kind === 'bonus') {
    return (
      <Modal>
        <img className="outcome-icon pop" src={art('ui/star')} alt="" />
        <h2>Bonusfeld!</h2>
        <p>Du darfst gleich nochmal würfeln – ohne Energie.</p>
        <RewardList reward={outcome.reward} />
        <div className="modal-actions"><Button big onClick={() => onBonus(outcome.reward)}>Juhu!</Button></div>
      </Modal>
    )
  }
  if (outcome.kind === 'minigame') {
    const info = GAME_INFO[outcome.game]
    return (
      <Modal>
        <img className="region-art" src={art(info.img)} alt="" />
        <h2>{info.name}</h2>
        <p className="level-tag">Level {nextLevel(gameLevel[outcome.game])} von {LEVEL_COUNT}</p>
        <p>{info.intro} Alles, was du sammelst, nimmst du mit.</p>
        <div className="modal-actions">
          <Button big onClick={() => onGame(outcome.game)}>Abenteuer starten</Button>
          <Button variant="ghost" onClick={onLater}>Später</Button>
        </div>
      </Modal>
    )
  }
  if (outcome.kind === 'goal') {
    return (
      <Modal>
        <img className="result-fox" src={art('fynnox/celebrate')} alt="" />
        <h2>{regionName} geschafft!</h2>
        <p>Du bekommst ein Abzeichen, einen Welt-Token und eine große Truhe.</p>
        <RewardList reward={goalReward(regionIdx)} />
        <div className="modal-actions"><Button big onClick={onGoal}>Belohnung holen</Button></div>
      </Modal>
    )
  }
  return null
}

function DieFace({ n }: { n: number }) {
  const spots: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }
  return (
    <div className="die-face">
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={spots[n].includes(i) ? 'pip' : ''} />
      ))}
    </div>
  )
}

function fogStyle(i: number) {
  const extra = i === REGIONS.length - 1 ? TOP_PAD : 0
  const top = bandBottom(i) - BAND_H - extra
  return { top: `${(top / MAP_H) * 100}%`, height: `${((BAND_H + extra) / MAP_H) * 100}%` }
}

function wait(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

function fmt(ms: number) {
  const s = Math.ceil(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
