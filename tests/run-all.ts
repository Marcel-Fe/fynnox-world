import assert from 'node:assert/strict'
import { FIELDS, LAST_FIELD, REGIONS, moveBack, moveForward, movePath, regionFields } from '../src/board/board.ts'
import { courageHit, courageZone, needleAt, resolveField } from '../src/board/outcomes.ts'
import { createMachine, frameFor, stepMachine } from '../src/games/characterMachine.ts'
import { GOAL_X, GROUND, createSim, meters, playerBox, runReward, speedAt, tick } from '../src/games/temple/sim.ts'
import {
  ENERGY_MAX,
  ENERGY_REFILL_MS,
  applyReward,
  claimDaily,
  completeRegion,
  initialState,
  refreshEnergy,
  spendEnergy,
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

// ---------- Tempel-Flucht ----------
/** Bot mit Vorausschau: springt/rutscht rechtzeitig. Beweist, dass jede Strecke fair ist. */
function botRun(seed: number) {
  const s = createSim(seed)
  const dt = 1 / 60
  tick(s, { jump: true, slide: false }, dt) // Start
  let guard = 0
  while (s.phase === 'running' && guard++ < 60 * 200) {
    const box = playerBox(s)
    const v = speedAt(s.x)
    const next = s.level.hazards.find((h) => h.x + h.w > box.left)
    let jump = false
    let slide = false
    if (next) {
      const dist = next.x - box.right
      if (next.kind === 'barrier') slide = dist < v * 0.16 && dist > -next.w
      else {
        const lead = next.kind === 'gap' ? 0.2 : 0.3
        jump = s.onGround && dist < v * lead && dist > -20
      }
    }
    tick(s, { jump, slide }, dt)
  }
  return s
}

test('Tempel-Flucht: Bot schafft 25 Zufallsstrecken ohne Treffer', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const s = botRun(seed)
    assert.equal(s.phase, 'won', `Strecke ${seed}: ${s.phase} bei ${meters(s)} m`)
    assert.equal(s.hearts, 3, `Strecke ${seed}: Treffer bei fairem Spiel`)
    assert.ok(s.coins > 20, `Strecke ${seed}: zu wenig Münzen (${s.coins})`)
  }
})

test('Tempel-Flucht: wer nichts tut, wird vom Felsen erwischt – Beute bleibt', () => {
  const s = createSim(3)
  tick(s, { jump: true, slide: false }, 1 / 60)
  let guard = 0
  while (s.phase === 'running' && guard++ < 60 * 200) tick(s, { jump: false, slide: false }, 1 / 60)
  assert.equal(s.phase, 'caught')
  const r = runReward(s)
  assert.ok(r.coins >= s.coins)
  assert.equal(r.energy, 0)
})

test('Tempel-Flucht: Strecke hat Truhen, Checkpoint, Kristalle und alle Hindernisarten', () => {
  const s = createSim(7)
  const kinds = new Set(s.level.hazards.map((h) => h.kind))
  for (const k of ['spikes', 'crate', 'barrier', 'gap']) assert.ok(kinds.has(k as never), `fehlt: ${k}`)
  assert.equal(s.level.pickups.filter((p) => p.kind === 'chest').length, 2)
  assert.equal(s.level.pickups.filter((p) => p.kind === 'flag').length, 1)
  assert.ok(s.level.pickups.some((p) => p.kind === 'crystal'))
  assert.ok(s.level.hazards.every((h) => h.x < GOAL_X))
  assert.equal(s.y, GROUND)
})

console.log(`\n${passed} Tests bestanden, ${failures.length} fehlgeschlagen`)
if (failures.length) {
  console.log(failures.join('\n'))
  process.exit(1)
}
