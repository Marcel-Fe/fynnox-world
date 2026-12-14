import assert from 'node:assert/strict'
import { FIELDS, LAST_FIELD, REGIONS, moveBack, moveForward, movePath, regionFields } from '../src/board/board.ts'
import { courageHit, courageZone, needleAt, resolveField } from '../src/board/outcomes.ts'
import { createMachine, frameFor, stepMachine } from '../src/games/characterMachine.ts'
import { DIVE_LEVELS } from '../src/games/dive/levels.ts'
import { createDiveMachine, stepDiveMachine } from '../src/games/dive/machine.ts'
import {
  BUTTONS_H,
  FOX,
  HALF_WIDTH,
  LEDGE_HALF,
  SWIM_LIMIT,
  VIEW_AHEAD,
  blockedSpan,
  buildTrack as buildDive,
  createDive,
  diveMeters,
  foxScreenY,
  pathX,
  tickDive,
} from '../src/games/dive/sim.ts'
import { buildTrack as buildHover, createHover, hoverMeters, speedAt as hoverSpeed, tickHover } from '../src/games/hover/sim.ts'
import { HOVER_LEVELS } from '../src/games/hover/levels.ts'
import { createHoverMachine, stepHoverMachine } from '../src/games/hover/machine.ts'
import { GAME_IDS, LEVEL_COUNT, bonusHearts, newProgress, nextLevel, recordFail, recordWin, starsForHits } from '../src/games/levels.ts'
import { runReward } from '../src/games/reward.ts'
import { TEMPLE_LEVELS } from '../src/games/temple/levels.ts'
import { GROUND, buildTrack, createSim, meters, playerBox, speedAt, tick, viewAhead } from '../src/games/temple/sim.ts'
import { PLAY, SKILLS, attemptsToClear } from './human.ts'
import {
  ENERGY_MAX,
  ENERGY_REFILL_MS,
  applyReward,
  claimDaily,
  completeRegion,
  initialState,
  journeyDone,
  normalizeSave,
  refreshEnergy,
  spendEnergy,
  startNewJourney,
  xpForLevel,
} from '../src/state/logic.ts'

let passed = 0
const failures: string[] = []
function test(name: string, fn: () => void) {
  try {
    fn()
    passed++
  } catch (e) {
    failures.push(`✗ ${name}\n   ${(e as Error).message}`)
  }
}

// ---------- Brett ----------
test('jede Region endet mit einem Zielfeld, Brett beginnt mit Start', () => {
  assert.equal(FIELDS[0].type, 'start')
  for (const r of REGIONS) {
    const f = regionFields(r.id)
    assert.ok(f.length >= 6, `${r.id} zu kurz`)
    assert.equal(f[f.length - 1].type, 'goal', `${r.id} ohne Ziel`)
  }
  FIELDS.forEach((f, i) => assert.equal(f.index, i))
})

test('jede Region hat ein Minispiel-Feld und Spannung (Gefahr oder Falle)', () => {
  for (const r of REGIONS) {
    const types = regionFields(r.id).map((f) => f.type)
    assert.ok(types.includes('minigame'), r.id)
    assert.ok(types.includes('danger') || types.includes('trap'), r.id)
  }
})

test('Würfelzug stoppt am Zielfeld der Region', () => {
  const goal = regionFields('city').at(-1)!.index
  const path = movePath(goal - 2, 6)
  assert.deepEqual(path, [goal - 1, goal])
})

test('Würfelzug geht vom Ziel in die nächste Region weiter', () => {
  const goal = regionFields('city').at(-1)!.index
  assert.deepEqual(movePath(goal, 2), [goal + 1, goal + 2])
})

test('Brettende wird nicht überschritten', () => {
  assert.deepEqual(movePath(LAST_FIELD, 4), [])
  assert.equal(moveForward(LAST_FIELD - 1, 5), LAST_FIELD)
})

test('Rückwärts nie vor den Anfang der Region', () => {
  const first = regionFields('forest')[0].index
  assert.equal(moveBack(first + 1, 3), first)
})

// ---------- Feldwirkungen ----------
test('jedes Feld liefert eine gültige Wirkung', () => {
  let seed = 1
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (const f of FIELDS) {
    const o = resolveField(f, rng)
    assert.ok(o.kind)
    if (f.type === 'minigame') assert.equal(o.kind, 'minigame')
    if (f.type === 'trap') assert.equal(o.kind, 'courage')
  }
})

test('Mut-Probe: Zeiger pendelt 0..1 und Zone ist triffbar', () => {
  for (let t = 0; t < 5; t += 0.01) {
    const n = needleAt(t, 1.1)
    assert.ok(n >= 0 && n <= 1)
  }
  for (const d of [1, 2]) {
    const z = courageZone(d)
    let hits = 0
    for (let t = 0; t < 4; t += 0.005) if (courageHit(t, d)) hits++
    assert.ok(hits > 0, `Zone ${d} nie triffbar`)
    assert.ok(z.start >= 0 && z.end <= 1)
  }
})

// ---------- Spielstand ----------
test('Belohnung + Level-Aufstieg füllt Energie und schenkt Kristalle', () => {
  const s = { ...initialState(0), energy: 1 }
  const { state, levelUps } = applyReward(s, { xp: xpForLevel(1) + 5, coins: 10 })
  assert.equal(levelUps, 1)
  assert.equal(state.playerLevel, 2)
  assert.equal(state.xp, 5)
  assert.equal(state.energy, ENERGY_MAX)
  assert.equal(state.crystals, s.crystals + 10)
  assert.equal(state.coins, s.coins + 10)
})

test('Münzen fallen nie unter 0', () => {
  const s = initialState(0)
  assert.equal(applyReward(s, { coins: -9999 }).state.coins, 0)
})

test('Energie: verbrauchen, nachlaufen, Obergrenze', () => {
  let s = initialState(0)
  s = spendEnergy(s, 1000)!
  assert.equal(s.energy, ENERGY_MAX - 1)
  assert.equal(refreshEnergy(s, 1000 + ENERGY_REFILL_MS - 1).energy, ENERGY_MAX - 1)
  assert.equal(refreshEnergy(s, 1000 + ENERGY_REFILL_MS).energy, ENERGY_MAX)
  let empty = { ...initialState(0), energy: 0, energyUpdatedAt: 0 }
  assert.equal(spendEnergy(empty, 10), null)
  empty = refreshEnergy(empty, ENERGY_REFILL_MS * 2 + 5)
  assert.equal(empty.energy, 2)
  assert.equal(empty.energyUpdatedAt, ENERGY_REFILL_MS * 2)
})

test('Region abschließen schaltet die nächste frei und vergibt Abzeichen', () => {
  const s = completeRegion(initialState(0), 'city')
  assert.ok(s.regionProgress.city.completed)
  assert.ok(s.regionProgress.forest.unlocked)
  assert.ok(!s.regionProgress.beach.unlocked)
  assert.deepEqual(s.collection.badges, ['city'])
  assert.deepEqual(completeRegion(s, 'city').collection.badges, ['city'])
})

test('Tagesbelohnung: einmal pro Tag, Serie läuft ohne Zurücksetzen weiter', () => {
  const day1 = new Date('2026-12-11T10:00:00').getTime()
  const a = claimDaily(initialState(day1), day1)!
  assert.equal(a.day, 1)
  assert.equal(claimDaily(a.state, day1 + 3600_000), null)
  const later = new Date('2026-12-15T10:00:00').getTime() // Pause von 4 Tagen
  const b = claimDaily(a.state, later)!
  assert.equal(b.day, 2)
})

// ---------- Figur ----------
test('Zustandsmaschine: Sprungablauf in der verlangten Reihenfolge', () => {
  let m = createMachine()
  const seen: string[] = [m.state]
  const step = (onGround: boolean, vy: number, sliding = false, dt = 0.05) => {
    m = stepMachine(m, { onGround, vy, sliding, running: true, hit: false, finished: false }, dt)
    if (seen.at(-1) !== m.state) seen.push(m.state)
  }
  step(true, 0)
  step(false, -1300)
  step(false, -1200)
  step(false, -1000)
  step(false, -100)
  step(false, 600)
  step(true, 0)
  step(true, 0, false, 0.2)
  step(true, 0, false, 0.2)
  assert.deepEqual(seen, ['idle', 'run', 'jump_start', 'jump_rise', 'jump_peak', 'fall', 'land', 'run'])
})

test('Zustandsmaschine: Rutschablauf start → loop → end → run', () => {
  let m = { state: 'run' as const, time: 0 } as ReturnType<typeof createMachine>
  const seen: string[] = ['run']
  const step = (sliding: boolean, dt = 0.12) => {
    m = stepMachine(m, { onGround: true, vy: 0, sliding, running: true, hit: false, finished: false }, dt)
    if (seen.at(-1) !== m.state) seen.push(m.state)
  }
  step(true)
  step(true)
  step(true)
  step(false)
  step(false, 0.2)
  step(false, 0.2)
  assert.deepEqual(seen, ['run', 'slide_start', 'slide_loop', 'slide_end', 'run'])
  assert.ok(frameFor(m).startsWith('run_'))
})

// ---------- Weiterkommen auf dem Brett ----------
test('Spielstand 0.1 wird übernommen: Münzen, Ort und Regionen bleiben', () => {
  const { pending: _p, games: _g, journey: _j, freeRoll: _f, ...rest } = initialState(0)
  const old = { ...rest, version: 1, coins: 777, boardPosition: 4, stats: { templeBest: 312, templeRuns: 5 } }
  const s = normalizeSave(old as never, 0)
  assert.equal(s.coins, 777)
  assert.equal(s.boardPosition, 4)
  assert.equal(s.stats.templeBest, 312)
  assert.equal(s.stats.hoverBest, 0)
  assert.equal(s.games.temple.unlocked, 1)
  assert.equal(s.games.hover.stars.length, LEVEL_COUNT)
  assert.equal(s.pending, null)
})

test('Spielstand 0.1 und 0.2: alles bleibt, Tauchen kommt mit Level 1 dazu', () => {
  const temple = { unlocked: 6, stars: [3, 2, 1, 3, 1, 0, 0, 0, 0, 0, 0, 0], fails: 1, failLevel: 6 }
  const hover = { unlocked: 3, stars: [3, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], fails: 0, failLevel: 0 }
  const stats = { templeBest: 420, templeRuns: 9, hoverBest: 360, hoverRuns: 4 }
  for (const games of [{ temple }, { temple, hover }]) {
    const s = normalizeSave({ coins: 321, games, stats } as never, 0)
    assert.equal(s.coins, 321)
    assert.deepEqual(s.games.temple, temple)
    assert.deepEqual(s.games.hover, 'hover' in games ? hover : newProgress())
    assert.deepEqual(s.games.dive, newProgress())
    assert.deepEqual(s.stats, { ...stats, diveBest: 0, diveRuns: 0 })
  }
})

test('verlorenes Regionsziel wird repariert', () => {
  const beach = regionFields('beach')[2].index
  const s = normalizeSave({ boardPosition: beach }, 0)
  assert.ok(s.regionProgress.city.completed && s.regionProgress.forest.completed)
  assert.ok(s.regionProgress.beach.unlocked)
  const onGoal = normalizeSave({ boardPosition: regionFields('city').at(-1)!.index }, 0)
  assert.deepEqual(onGoal.pending, { kind: 'goal' })
})

test('offene Feldwirkung übersteht Speichern und Laden', () => {
  const s = { ...initialState(0), boardPosition: 2, pending: resolveField(FIELDS[2], () => 0.5) }
  assert.deepEqual(normalizeSave(JSON.parse(JSON.stringify(s)), 0).pending, s.pending)
})

test('Beute einer abgebrochenen Partie kommt beim nächsten Öffnen genau einmal an', () => {
  const s = normalizeSave({ coins: 50, runLoot: { coins: 12, crystals: 2 } }, 0)
  assert.equal(s.coins, 62)
  assert.equal(s.runLoot, null)
  assert.equal(normalizeSave(s, 0).coins, 62)
  assert.equal(runReward({ won: false, meters: 0, coins: 0, crystals: 0, chests: 0 }).xp, 0)
})

test('nach der letzten Region beginnt eine neue Weltreise', () => {
  let s = { ...initialState(0), boardPosition: LAST_FIELD }
  assert.ok(!journeyDone(s))
  for (const r of REGIONS) s = completeRegion(s, r.id)
  assert.ok(journeyDone(s))
  const n = startNewJourney(s)
  assert.equal(n.boardPosition, 0)
  assert.equal(n.journey, 2)
  assert.ok(REGIONS.every((r) => n.regionProgress[r.id].unlocked && !n.regionProgress[r.id].completed))
  assert.equal(n.collection.badges.length, REGIONS.length)
  assert.ok(!journeyDone(n))
})

test('500 ganze Weltreisen: kein Feld hält auf, jede Region wird abgeschlossen', () => {
  let seed = 4711
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let run = 0; run < 500; run++) {
    let s = initialState(0)
    let rolls = 0
    while (!journeyDone(s)) {
      assert.ok(++rolls < 400, `hängt auf Feld ${s.boardPosition}`)
      const land = (pos: number) => {
        s = { ...s, boardPosition: pos }
        const f = FIELDS[pos]
        assert.ok(s.regionProgress[f.region].unlocked, `Feld ${pos} liegt in gesperrter Region`)
        const o = resolveField(f, rng)
        if (o.kind === 'goal') s = completeRegion(s, f.region)
        if (o.kind === 'courage' && rng() < 0.5) s = { ...s, boardPosition: moveBack(pos, o.failBack) }
        if (o.kind === 'event' && o.card.move) {
          const to = o.card.move > 0 ? moveForward(pos, o.card.move) : moveBack(pos, -o.card.move)
          if (to > pos) land(to)
          else s = { ...s, boardPosition: to }
        }
      }
      const path = movePath(s.boardPosition, 1 + Math.floor(rng() * 6))
      land(path.at(-1) ?? s.boardPosition)
    }
  }
})

// ---------- Level-Regeln ----------
test('Level: Sieg öffnet das nächste, Sterne werden nie weniger', () => {
  assert.deepEqual([0, 1, 2, 5].map((h) => starsForHits(h)), [3, 2, 1, 1])
  assert.equal(starsForHits(0, true), 2)
  const a = recordWin(newProgress(), 1, 3)
  assert.ok(a.firstClear && a.unlockedNew)
  assert.equal(a.progress.unlocked, 2)
  assert.equal(nextLevel(a.progress), 2)
  const b = recordWin(a.progress, 1, 1)
  assert.equal(b.progress.stars[0], 3)
  assert.ok(!b.firstClear && !b.unlockedNew)
  let p = newProgress()
  for (let l = 1; l <= LEVEL_COUNT; l++) p = recordWin(p, l, l === 4 ? 1 : 3).progress
  assert.equal(p.unlocked, LEVEL_COUNT)
  assert.equal(nextLevel(p), 4)
})

test('Level: Hilfsherz nach 2 und 4 Fehlversuchen, weg nach dem Sieg', () => {
  let p = newProgress()
  const seen = [bonusHearts(p, 1)]
  for (let i = 0; i < 4; i++) {
    p = recordFail(p, 1)
    seen.push(bonusHearts(p, 1))
  }
  assert.deepEqual(seen, [0, 0, 1, 1, 2])
  assert.equal(bonusHearts(p, 2), 0)
  assert.equal(bonusHearts(recordWin(p, 1, 1).progress, 1), 0)
})

test('alle Spiele haben 12 Level, die von Anfang bis Ende länger und schneller werden', () => {
  for (const list of [TEMPLE_LEVELS, HOVER_LEVELS, DIVE_LEVELS]) {
    assert.equal(list.length, LEVEL_COUNT)
    for (let i = 1; i < list.length; i++) {
      assert.ok(list[i].goalM > list[i - 1].goalM)
      assert.ok(list[i].v1 > list[i - 1].v1)
    }
  }
})

// ---------- Spielbarkeit mit menschlichen Fehlern ----------
for (const game of GAME_IDS) {
  test(`${game}: jedes Level ist auch für Kinder schaffbar, Level 1 fast immer sofort`, () => {
    const [, normal, kid] = SKILLS
    const runs = 24
    for (let level = 1; level <= LEVEL_COUNT; level++) {
      let first = 0
      let normalWins = 0
      let worst = 0
      for (let i = 1; i <= runs; i++) {
        const n = attemptsToClear(game, level, kid, i)
        if (n === 1) first++
        worst = Math.max(worst, n)
        if (PLAY[game](level, normal, i).won) normalWins++
      }
      assert.ok(worst <= 7, `Level ${level}: ein Kind brauchte ${worst} Versuche`)
      assert.ok(normalWins / runs >= 0.8, `Level ${level}: normal nur ${normalWins}/${runs}`)
      // Kein Sprung in der Schwierigkeit: auch spätere Level gelingen oft gleich beim ersten Mal
      assert.ok(first / runs >= 0.4, `Level ${level}: nur ${first}/${runs} Kinder beim ersten Mal`)
      if (level === 1) assert.ok(first / runs >= 0.9, `Level 1: nur ${first}/${runs} beim ersten Mal`)
    }
  })
}

// ---------- Tempel-Flucht ----------
/** Bot mit Vorausschau: springt/rutscht rechtzeitig. Beweist, dass 3 Sterne möglich sind. */
function botRun(level: number, fromFlag = false) {
  const s = createSim(level, { fromFlag })
  const dt = 1 / 60
  tick(s, { jump: true, slide: false }, dt) // Start
  let guard = 0
  while (s.phase === 'running' && guard++ < 60 * 200) {
    const box = playerBox(s)
    const v = speedAt(s.x, s.def)
    const next = s.level.hazards.find((h) => h.x + h.w > box.left)
    let jump = false
    let slide = false
    if (next) {
      const dist = next.x - box.right
      if (next.kind === 'barrier') slide = dist < v * 0.16 && dist > -next.w
      else jump = s.onGround && dist < v * (next.kind === 'gap' ? 0.2 : 0.3) && dist > -20
    }
    tick(s, { jump, slide }, dt)
  }
  return s
}

test('Tempel-Flucht: jedes Level ist ohne Treffer möglich, auch ab der Fahne', () => {
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    for (const fromFlag of [false, true]) {
      const s = botRun(level, fromFlag)
      assert.equal(s.phase, 'won', `Level ${level}: ${s.phase} bei ${meters(s)} m`)
      assert.equal(s.hits, 0, `Level ${level}: Treffer bei fairem Spiel`)
    }
  }
})

test('Tempel-Flucht: man sieht jedes Hindernis mindestens 0,85 Sekunden vorher', () => {
  // schmalstes gängiges Handyformat (iPhone, 390 × 844)
  for (const [i, def] of TEMPLE_LEVELS.entries()) {
    const time = viewAhead() / def.v1
    assert.ok(time >= 0.85, `Level ${i + 1}: nur ${time.toFixed(2)} s`)
  }
})

test('Tempel-Flucht: gedrückt halten rutscht weiter, Antippen in der Luft zählt nach der Landung', () => {
  const dt = 1 / 120
  const s = createSim(1)
  s.level.hazards = []
  tick(s, { jump: true, slide: false }, dt)
  for (let i = 0; i < 40; i++) tick(s, { jump: false, slide: false }, dt)
  assert.ok(!s.onGround)
  tick(s, { jump: false, slide: true, slideHeld: true }, dt)
  for (let i = 0; i < 240; i++) tick(s, { jump: false, slide: false, slideHeld: true }, dt)
  assert.ok(s.onGround && s.slideLeft > 0, 'rutscht nach 2 Sekunden Halten nicht mehr')
  for (let i = 0; i < 30; i++) tick(s, { jump: false, slide: false }, dt)
  assert.equal(s.slideLeft, 0)
})

test('Tempel-Flucht: wer nichts tut, wird vom Felsen erwischt – Beute bleibt', () => {
  const s = createSim(6)
  tick(s, { jump: true, slide: false }, 1 / 60)
  let guard = 0
  while (s.phase === 'running' && guard++ < 60 * 200) tick(s, { jump: false, slide: false }, 1 / 60)
  assert.equal(s.phase, 'caught')
  const r = runReward({ won: false, meters: meters(s), coins: s.coins, crystals: s.crystals, chests: s.chests })
  assert.ok(r.coins! >= s.coins)
  assert.equal(r.energy, 0)
})

test('Tempel-Flucht: jede Strecke hat Truhen und Fahne, zeigt nur angekündigte Hindernisse', () => {
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const t = buildTrack(level)
    const kinds = new Set(t.hazards.map((h) => h.kind))
    assert.deepEqual([...kinds].sort(), [...TEMPLE_LEVELS[level - 1].kinds].sort(), `Level ${level}`)
    assert.equal(t.pickups.filter((p) => p.kind === 'chest').length, 2)
    assert.equal(t.pickups.filter((p) => p.kind === 'flag').length, 1)
    assert.ok(t.hazards.every((h) => h.x < t.goalX))
  }
  assert.equal(createSim(7).y, GROUND)
})

// ---------- Hoverboard-Rush ----------
test('Hoverboard: nie sind alle Spuren zu, jede Strecke hat Boost, Truhen und Fahne', () => {
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const t = buildHover(level)
    for (const o of t.obstacles) {
      const blocks = t.obstacles.filter((b) => b.kind === 'block' && Math.abs(b.z - o.z) < 3)
      assert.ok(new Set(blocks.map((b) => b.lane)).size <= 2, `Level ${level}: Reihe bei ${o.z} zu`)
    }
    for (const [kind, n] of [['boost', 2], ['chest', 2], ['flag', 1]] as const) {
      assert.equal(t.pickups.filter((p) => p.kind === kind).length, n, `Level ${level}: ${kind}`)
    }
    const zs = [...new Set(t.obstacles.map((o) => o.z))]
    for (let i = 1; i < zs.length; i++) {
      const time = (zs[i] - zs[i - 1]) / hoverSpeed(zs[i], HOVER_LEVELS[level - 1])
      assert.ok(time > 0.78, `Level ${level}: nur ${time.toFixed(2)} s zwischen zwei Reihen`)
    }
  }
})

test('Hoverboard: jedes Level ist ohne Treffer möglich', () => {
  const perfect = { name: 'perfekt', jitter: 0, miss: 0, react: 0.2 }
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const r = PLAY.hover(level, perfect, 1)
    assert.ok(r.won && r.hits === 0, `Level ${level}: ${r.hits} Treffer, ${JSON.stringify(r.hitsBy)}`)
  }
})

test('Hoverboard: Kisten kosten ein Herz, im Boost fliegen sie weg', () => {
  const run = (boost: number) => {
    const s = createHover(1)
    s.track.obstacles = [{ kind: 'block', z: 20, lane: 0, smashedAt: -1 }]
    s.track.pickups = []
    tickHover(s, { left: false, right: false, jump: true }, 1 / 60)
    s.boost = boost
    while (s.z < 30) tickHover(s, { left: false, right: false, jump: false }, 1 / 60)
    return s
  }
  assert.equal(run(0).hits, 1)
  const b = run(3)
  assert.equal(b.hits, 0)
  assert.ok(b.track.obstacles[0].smashedAt > 0)
  assert.ok(hoverMeters(b) >= 30)
})

test('Hoverboard-Zustände: schweben → links → schweben → Sprung → Landung → Boost', () => {
  let m = createHoverMachine()
  const seen: string[] = [m.state]
  const step = (over: object, dt = 0.1) => {
    m = stepHoverMachine(m, { onGround: true, steer: 0, boosting: false, hit: false, finished: false, ...over }, dt)
    if (seen.at(-1) !== m.state) seen.push(m.state)
  }
  step({ steer: -1 })
  step({})
  step({ onGround: false })
  step({})
  step({})
  step({})
  step({ boosting: true })
  assert.deepEqual(seen, ['hover_idle', 'left', 'hover_idle', 'jump', 'landing', 'hover_idle', 'boost'])
})

// ---------- Tauchen ----------
const STILL = { steer: 0, target: null }
const GO = { steer: 0, target: 0 }

test('Tauchen: jedes Level ist ohne Treffer möglich, auch ab der Fahne, und die Luft reicht', () => {
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    for (const fromFlag of [false, true]) {
      const s = createDive(level, { fromFlag })
      assert.equal(s.oxygen, 1)
      tickDive(s, GO, 1 / 120)
      let low = 1
      while (s.phase === 'running') {
        tickDive(s, { steer: 0, target: pathX(s.track, s.y + 0.9) }, 1 / 120)
        low = Math.min(low, s.oxygen)
      }
      assert.equal(s.phase, 'won', `Level ${level}: ${s.phase} bei ${diveMeters(s)} m`)
      assert.equal(s.hits, 0, `Level ${level}: Treffer auf dem sicheren Weg`)
      assert.ok(low > 0.4, `Level ${level}: Luft sinkt auf ${low.toFixed(2)}`)
    }
  }
})

test('Tauchen: in jeder Reihe ist eine Lücke deutlich breiter als Fynnox, der Münzweg führt hindurch', () => {
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const t = buildDive(level)
    for (const y of new Set(t.hazards.map((h) => h.y))) {
      const spans = t.hazards.filter((h) => h.y === y).map(blockedSpan).sort((a, b) => a[0] - b[0])
      let from = -HALF_WIDTH
      let widest = 0
      for (const [a, b] of [...spans, [HALF_WIDTH, HALF_WIDTH]]) {
        widest = Math.max(widest, a - from)
        from = Math.max(from, b)
      }
      assert.ok(widest >= FOX.w * 2 + 2, `Level ${level} bei ${y.toFixed(0)} m: Lücke nur ${widest.toFixed(1)} m`)
      const x = pathX(t, y)
      assert.ok(Math.abs(x) < SWIM_LIMIT && spans.every(([a, b]) => x + FOX.w < a || x - FOX.w > b), `Level ${level} bei ${y.toFixed(0)} m`)
    }
  }
})

test('Tauchen: man sieht jede Gefahr mindestens 0,85 Sekunden vorher', () => {
  for (const [i, def] of DIVE_LEVELS.entries()) {
    // Frei sichtbar ist nur der Streifen zwischen Fynnox und den Pfeilknöpfen – auch auf kleinen Handys
    for (const [w, h] of [[390, 844], [375, 667], [360, 640], [320, 568], [430, 932]]) {
      const seen = Math.min(VIEW_AHEAD, (h - BUTTONS_H - foxScreenY(w, h)) / (w / (HALF_WIDTH * 2)))
      const time = (seen - LEDGE_HALF - FOX.h) / def.v1
      assert.ok(time >= 0.85, `Level ${i + 1} bei ${w}×${h}: nur ${time.toFixed(2)} s`)
    }
  }
})

test('Tauchen: jede Strecke hat Truhen, Fahne und Blasen und zeigt nur angekündigte Gefahren', () => {
  const kindsOf = { ledge: ['ledge'], gate: ['ledge'], current: ['ledge', 'current'], jelly: ['jelly'], swarm: ['jelly'], urchin: ['urchin'] }
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const t = buildDive(level)
    const seen = new Set([...t.hazards.map((h) => h.kind), ...(t.currents.length ? ['current'] : [])])
    assert.deepEqual([...seen].sort(), [...new Set(DIVE_LEVELS[level - 1].rows.flatMap((r) => kindsOf[r]))].sort(), `Level ${level}`)
    const count = (kind: string) => t.pickups.filter((p) => p.kind === kind).length
    assert.equal(count('chest'), 2, `Level ${level}`)
    assert.equal(count('flag'), 1, `Level ${level}`)
    assert.ok(count('oxygen') >= 2 && count('crystal') >= 3, `Level ${level}`)
    assert.ok(t.hazards.every((h) => h.y < t.goalY - 4))
  }
})

test('Tauchen: wer nichts tut, kommt nicht an – Beute bleibt', () => {
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const s = createDive(level)
    tickDive(s, GO, 1 / 120)
    while (s.phase === 'running') tickDive(s, STILL, 1 / 120)
    assert.equal(s.phase, 'caught', `Level ${level}`)
    const r = runReward({ won: false, meters: diveMeters(s), coins: s.coins, crystals: s.crystals, chests: s.chests })
    assert.ok(r.coins! >= s.coins && s.coins > 0)
  }
})

/** leeres Wasser, um eine Regel einzeln zu prüfen */
function emptySea(level = 1) {
  const s = createDive(level)
  s.track.hazards = []
  s.track.currents = []
  s.track.pickups = []
  tickDive(s, GO, 1 / 120)
  return s
}

test('Tauchen: wer das Ziel mit dem letzten Atemzug erreicht, hat gewonnen', () => {
  const s = emptySea()
  s.hearts = 1
  s.oxygen = 1e-6
  s.y = s.track.goalY - 0.001
  tickDive(s, STILL, 1 / 120)
  assert.equal(s.phase, 'won')
  assert.equal(s.hits, 0)
})

test('Tauchen: leere Luft kostet ein Herz und füllt halb auf, eine Blase füllt nach', () => {
  const s = emptySea()
  s.oxygen = 0.251
  const events: string[] = []
  const run = (sec: number) => {
    for (let i = 0; i < sec * 120; i++) {
      tickDive(s, STILL, 1 / 120)
      events.push(...s.events)
    }
  }
  run(0.2)
  assert.deepEqual(events, ['lowair'])
  s.oxygen = 0.001
  run(0.2)
  assert.equal(s.phase, 'running')
  assert.equal(s.hearts, 2)
  assert.ok(s.oxygen > 0.49 && s.oxygen <= 0.5)
  s.track.pickups = [{ kind: 'oxygen', y: s.y + 2, x: 0, taken: false, takenAt: 0 }]
  run(1)
  assert.ok(events.includes('oxygen') && s.oxygen > 0.9)
})

test('Tauchen: Level 1 schafft man auch ohne eine einzige Blase', () => {
  const s = createDive(1)
  s.track.pickups = s.track.pickups.filter((p) => p.kind !== 'oxygen' && p.kind !== 'flag')
  tickDive(s, GO, 1 / 120)
  while (s.phase === 'running') tickDive(s, { steer: 0, target: pathX(s.track, s.y + 0.9) }, 1 / 120)
  assert.ok(s.phase === 'won' && s.hits === 0 && s.oxygen > 0.2)
})

test('Tauchen: Strömung schiebt zur Seite, kostet kein Herz, und man kommt dagegen an', () => {
  const run = (steer: number) => {
    const s = emptySea()
    s.track.currents = [{ y: s.y + 0.5, h: 5, dir: 1 }]
    for (let i = 0; i < 60; i++) tickDive(s, { steer, target: null }, 1 / 120)
    return s
  }
  const drift = run(0)
  assert.ok(drift.x > 0.5 && drift.hits === 0)
  assert.ok(run(-1).x < -0.5)
})

test('Tauchen: Fynnox schwimmt genau zum Finger und bleibt dort ruhig', () => {
  const s = emptySea()
  for (let i = 0; i < 240; i++) tickDive(s, { steer: 0, target: 2.5 }, 1 / 120)
  assert.ok(Math.abs(s.x - 2.5) < 0.05 && Math.abs(s.vx) < 0.1)
  for (let i = 0; i < 240; i++) tickDive(s, { steer: 0, target: 9 }, 1 / 120)
  assert.equal(s.x, SWIM_LIMIT)
  for (let i = 0; i < 60; i++) tickDive(s, STILL, 1 / 120)
  assert.equal(s.vx, 0)
})

test('Tauch-Zustände: schwimmen → sammeln → schwimmen → Luft → Treffer → Ziel', () => {
  let m = createDiveMachine()
  const seen: string[] = [m.state]
  const step = (over: object, dt = 0.1) => {
    m = stepDiveMachine(m, { pickup: false, oxygen: false, hit: false, finished: false, ...over }, dt)
    if (seen.at(-1) !== m.state) seen.push(m.state)
  }
  step({ pickup: true })
  step({}, 0.3)
  step({ oxygen: true })
  step({ pickup: true })
  step({ hit: true })
  step({ oxygen: true })
  step({}, 0.6)
  step({ finished: true })
  assert.deepEqual(seen, ['swim', 'pickup', 'swim', 'oxygen_gain', 'hit', 'swim', 'goal'])
})

console.log(`\n${passed} Tests bestanden, ${failures.length} fehlgeschlagen`)
if (failures.length) {
  console.log(failures.join('\n'))
  process.exit(1)
}
