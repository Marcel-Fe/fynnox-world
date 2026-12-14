import { BASE_HEARTS } from '../levels.ts'
import { mulberry32, shuffle } from '../rng.ts'
import { DIVE_LEVELS, type DiveLevel, type RowKind } from './levels.ts'
import { createDiveMachine, stepDiveMachine, type DiveMachine } from './machine.ts'

/** Maße in Metern: y = Tiefe (nach unten), x = quer, 0 = Mitte */
export const HALF_WIDTH = 5
/** So weit kommt Fynnox zur Seite; die Riffwand dahinter tut nicht weh */
export const SWIM_LIMIT = 4.1
/** Auch auf kleinen Handys (iPhone SE) sieht man mindestens so weit unter Fynnox, ehe die Knöpfe beginnen */
export const VIEW_AHEAD = 8
/** Bildpunkte, die oben die Anzeige und unten die Pfeilknöpfe brauchen */
export const HUD_H = 205
export const BUTTONS_H = 130
/** halbe Trefferfläche – deutlich kleiner als das Bild von Fynnox */
export const FOX = { w: 0.6, h: 0.5 }
export const LEDGE_HALF = 0.55
export const JELLY_R = 0.75
export const URCHIN_R = 0.75

export const MAX_VX = 6.5
const ACCEL = 32
export const CURRENT_PUSH = 2.6
const INVULNERABLE = 1.6
const STUMBLE = 0.5
/** Eine Blase füllt den halben Vorrat */
export const OXYGEN_GAIN = 0.5
export const LOW_AIR = 0.25

export type Hazard =
  /** side −1: Fels ragt von links bis x = edge; +1: von rechts */
  | { kind: 'ledge'; y: number; side: -1 | 1; edge: number }
  | { kind: 'jelly'; y: number; x0: number; amp: number; w: number; phase: number }
  | { kind: 'urchin'; y: number; x: number }

export interface Current {
  y: number
  h: number
  dir: -1 | 1
}

export type PickupKind = 'coin' | 'crystal' | 'oxygen' | 'chest' | 'flag'

export interface Pickup {
  kind: PickupKind
  y: number
  x: number
  taken: boolean
  takenAt: number
}

export interface Track {
  goalY: number
  hazards: Hazard[]
  currents: Current[]
  pickups: Pickup[]
  /** sicherer Weg: in jeder Reihe die Mitte der Lücke */
  path: { y: number; x: number }[]
}

export function speedAt(y: number, def: DiveLevel): number {
  const p = Math.min(1, Math.max(0, y / def.goalM))
  return def.v0 + (def.v1 - def.v0) * p
}

/** Wann kommt Fynnox ohne Treffer in dieser Tiefe an? (Tempo steigt gleichmäßig mit der Tiefe) */
export function timeAt(y: number, def: DiveLevel): number {
  const k = (def.v1 - def.v0) / def.goalM
  return Math.log(1 + (k * y) / def.v0) / k
}

export function jellyX(h: Extract<Hazard, { kind: 'jelly' }>, time: number): number {
  return h.x0 + h.amp * Math.sin(time * h.w + h.phase)
}

/** Welche Breite versperrt ein Hindernis? Quallen zählen mit ihrem ganzen Weg. */
export function blockedSpan(h: Hazard): [number, number] {
  if (h.kind === 'ledge') return h.side < 0 ? [-HALF_WIDTH, h.edge] : [h.edge, HALF_WIDTH]
  if (h.kind === 'urchin') return [h.x - URCHIN_R, h.x + URCHIN_R]
  return [h.x0 - h.amp - JELLY_R, h.x0 + h.amp + JELLY_R]
}

/** Der sichere Weg an einer Tiefe: hält an jeder Reihe die Lücke, schwingt dazwischen weich hinüber. */
export function pathX(track: Track, y: number): number {
  const { path } = track
  const i = path.findIndex((p) => p.y > y)
  if (i < 0) return path[path.length - 1].x
  if (i === 0) return path[0].x
  const a = path[i - 1]
  const b = path[i]
  const from = a.y + 1.3
  const t = Math.min(1, Math.max(0, (y - from) / Math.max(0.1, b.y - 1.6 - from)))
  return a.x + (b.x - a.x) * t * t * (3 - 2 * t)
}

/** Jedes Level hat immer dieselbe Strecke. In jeder Reihe bleibt eine Lücke frei. */
export function buildTrack(level: number): Track {
  const def = DIVE_LEVELS[level - 1]
  const rng = mulberry32(level * 911 + 17)
  const hazards: Hazard[] = []
  const currents: Current[] = []
  const pickups: Pickup[] = []
  const path: Track['path'] = [{ y: 0, x: 0 }]
  const track: Track = { goalY: def.goalM, hazards, currents, pickups, path }
  const put = (kind: PickupKind, y: number, x: number) => pickups.push({ kind, y, x, taken: false, takenAt: 0 })
  const between = (a: number, b: number) => a + rng() * (b - a)

  const chestAt = [0.34, 0.8].map((p) => p * def.goalM)
  let flagAt = def.goalM * 0.5
  const coinsAt = [4, 5.4, 6.8]
  let bag: RowKind[] = []
  let side: -1 | 1 = rng() < 0.5 ? -1 : 1
  let y = 13
  while (y < def.goalM - 10) {
    const v = speedAt(y, def)
    if (flagAt > 0 && y > flagAt) {
      put('flag', y, 0)
      path.push({ y, x: 0 })
      flagAt = 0
      y += v * 1.5
      continue
    }
    if (bag.length === 0) bag = shuffle([...def.rows, ...def.rows], rng)
    const drawn = bag.pop()!
    // Kurz vor dem Ziel keine Strömung mehr: der Felsen danach stünde zu nah am Tor
    const row: RowKind = drawn === 'current' && y + v * 2 > def.goalM - 10 ? 'ledge' : drawn
    const prev = path[path.length - 1]
    // Meist wechselt die Lücke die Seite – wer nur geradeaus taucht, kommt nicht weit
    if (rng() < 0.75) side = side < 0 ? 1 : -1
    const reach = row === 'swarm' ? between(0, 0.7) : row === 'gate' ? between(1.2, 2.4) : between(2.1, 2.7)
    let free = side * reach
    const g = def.gap / 2

    if (row === 'current') {
      const dir = rng() < 0.5 ? -1 : 1
      const h = v * 0.9
      currents.push({ y, h, dir })
      // Danach ruhiges Wasser: erst fangen, dann ausweichen
      y += h + v * 1.1
    }
    // Weg zur neuen Lücke muss gemütlich zu schaffen sein
    const time = (y - prev.y - 2.9) / v
    const far = Math.max(1, time * (MAX_VX - (row === 'current' ? CURRENT_PUSH : 0)) * 0.62)
    free = Math.max(prev.x - far, Math.min(prev.x + far, free))

    if (row === 'ledge' || row === 'current') {
      const from: -1 | 1 = free > 0 ? -1 : 1
      hazards.push({ kind: 'ledge', y, side: from, edge: free + from * g })
    } else if (row === 'gate') {
      hazards.push({ kind: 'ledge', y, side: -1, edge: free - g })
      hazards.push({ kind: 'ledge', y, side: 1, edge: free + g })
    } else if (row === 'urchin') {
      const dir = free > 0 ? -1 : 1
      for (let x = free + dir * (g + URCHIN_R); Math.abs(x) < HALF_WIDTH - 0.3; x += dir * 2.1) hazards.push({ kind: 'urchin', y, x })
    } else {
      for (const dir of row === 'swarm' ? [-1, 1] : [free > 0 ? -1 : 1]) {
        // Die Qualle pendelt zwischen Lücke und Riffwand
        const near = free + dir * (g + JELLY_R)
        const wall = dir * (HALF_WIDTH - 0.5)
        const amp = Math.min(1.4, Math.max(0.15, Math.abs(wall - near) / 2))
        const w = between(0.6, 0.85)
        // Beim Ankommen schwimmt sie von der Lücke weg: Was frei aussieht, bleibt dann auch frei
        const then = (dir > 0 ? 0 : Math.PI) + between(0.1, 0.8)
        hazards.push({ kind: 'jelly', y, x0: near + dir * amp, amp, w, phase: then - w * timeAt(y, def) })
      }
    }
    path.push({ y, x: free })

    // Münzen führen in die Lücke hinein
    for (let i = -3; i <= 1; i++) coinsAt.push(y + i * 1.4)

    const step = v * (def.rest + rng() * 0.3)
    y += step
  }
  path.push({ y: def.goalM, x: 0 })

  // Blasen, Truhen und Kristalle liegen mittig zwischen zwei Reihen, also nie direkt an einem Hindernis
  const airEvery = Math.min(0.38 * def.air, 14)
  const flagY = pickups.find((p) => p.kind === 'flag')?.y
  let lastAir = 0
  for (let i = 2; i < path.length; i++) {
    const a = path[i - 1]
    const b = path[i]
    const mid = (a.y + 1.3 + b.y - 1.6) / 2
    const v = speedAt(mid, def)
    if (a.y === flagY) lastAir = a.y
    if ((mid - lastAir) / v >= airEvery) {
      put('oxygen', mid, pathX(track, mid))
      lastAir = mid
    } else if (chestAt.length && mid > chestAt[0]) {
      put('chest', mid, pathX(track, mid))
      chestAt.shift()
    } else if (rng() < 0.45) put('crystal', mid, -pathX(track, mid) * 0.5 + between(-1.2, 1.2))
  }
  const extras = pickups.filter((p) => p.kind !== 'flag')
  for (const at of coinsAt) {
    const x = pathX(track, at)
    if (extras.every((e) => Math.hypot(e.x - x, e.y - at) > 1.3)) put('coin', at, x)
  }
  pickups.sort((a, b) => a.y - b.y)
  return track
}

export interface Input {
  /** −1 = links halten, 1 = rechts halten, 0 = nichts */
  steer: number
  /** Stelle, zu der Fynnox schwimmen soll (Finger im Bild), sonst null */
  target: number | null
}

export type Phase = 'ready' | 'running' | 'won' | 'caught'
export type DiveEvent = 'coin' | 'crystal' | 'chest' | 'flag' | 'oxygen' | 'lowair' | 'noair' | 'current' | 'hit' | 'won' | 'caught'

export interface DiveSim {
  phase: Phase
  def: DiveLevel
  track: Track
  startY: number
  time: number
  y: number
  x: number
  vx: number
  /** Luftvorrat 0–1 */
  oxygen: number
  /** Strömung, in der Fynnox gerade steckt: −1, 0, 1 */
  drift: number
  invulnerable: number
  stumble: number
  hearts: number
  hits: number
  coins: number
  crystals: number
  chests: number
  flag: boolean
  events: DiveEvent[]
  machine: DiveMachine
}

export interface StartOptions {
  hearts?: number
  fromFlag?: boolean
}

export function createDive(levelNo: number, opts: StartOptions = {}): DiveSim {
  const track = buildTrack(levelNo)
  const startY = opts.fromFlag ? (track.pickups.find((p) => p.kind === 'flag')?.y ?? 0) : 0
  for (const p of track.pickups) if (p.y <= startY) p.taken = true
  return {
    phase: 'ready',
    def: DIVE_LEVELS[levelNo - 1],
    track,
    startY,
    // Ab der Fahne läuft die Uhr weiter, damit die Quallen genauso treiben wie beim ersten Mal
    time: timeAt(startY, DIVE_LEVELS[levelNo - 1]),
    y: startY,
    x: 0,
    vx: 0,
    oxygen: 1,
    drift: 0,
    invulnerable: 0,
    stumble: 0,
    hearts: opts.hearts ?? BASE_HEARTS,
    hits: 0,
    coins: 0,
    crystals: 0,
    chests: 0,
    flag: startY > 0,
    events: [],
    machine: createDiveMachine(),
  }
}

function hit(s: DiveSim) {
  s.hearts -= 1
  s.hits += 1
  s.invulnerable = INVULNERABLE
  s.stumble = STUMBLE
  s.events.push('hit')
  if (s.hearts <= 0) {
    s.phase = 'caught'
    s.events.push('caught')
  }
}

export function touches(h: Hazard, x: number, y: number, time: number): boolean {
  if (h.kind === 'ledge') {
    if (Math.abs(h.y - y) > LEDGE_HALF + FOX.h) return false
    return h.side < 0 ? x - FOX.w < h.edge : x + FOX.w > h.edge
  }
  const hx = h.kind === 'jelly' ? jellyX(h, time) : h.x
  const r = h.kind === 'jelly' ? JELLY_R : URCHIN_R
  return Math.hypot((hx - x) / (r + FOX.w), (h.y - y) / (r + FOX.h)) < 1
}

export function tickDive(s: DiveSim, input: Input, dt: number): void {
  s.events = []
  if (s.phase === 'ready' && (input.steer !== 0 || input.target !== null)) s.phase = 'running'
  if (s.phase !== 'running') {
    s.machine = stepDiveMachine(s.machine, { pickup: false, oxygen: false, hit: false, finished: s.phase === 'won' }, dt)
    return
  }

  s.time += dt
  s.invulnerable = Math.max(0, s.invulnerable - dt)
  s.stumble = Math.max(0, s.stumble - dt)
  s.y += speedAt(s.y, s.def) * (s.stumble > 0 ? 0.5 : 1) * dt

  // Knöpfe gehen vor Finger; am Finger bremst Fynnox weich ab, statt zu zittern
  const wish =
    input.steer !== 0
      ? Math.sign(input.steer) * MAX_VX
      : input.target !== null
        ? Math.max(-1, Math.min(1, (input.target - s.x) * 1.6)) * MAX_VX
        : 0
  s.vx += Math.max(-ACCEL * dt, Math.min(ACCEL * dt, wish - s.vx))
  const stream = s.track.currents.find((c) => s.y > c.y && s.y < c.y + c.h)
  if (stream && s.drift === 0) s.events.push('current')
  s.drift = stream?.dir ?? 0
  s.x += (s.vx + s.drift * CURRENT_PUSH) * dt
  if (Math.abs(s.x) > SWIM_LIMIT) {
    s.x = Math.sign(s.x) * SWIM_LIMIT
    s.vx = 0
  }

  if (s.invulnerable <= 0 && s.track.hazards.some((h) => touches(h, s.x, s.y, s.time))) hit(s)

  let gotAir = false
  let gotItem = false
  for (const p of s.track.pickups) {
    if (p.taken || p.y > s.y + 1.5 || p.y < s.y - 1.5) continue
    // Die Fahne gilt immer; große Dinge lassen sich großzügiger greifen
    if (p.kind === 'flag' ? p.y > s.y : Math.hypot(p.x - s.x, p.y - s.y) > (p.kind === 'coin' ? 1.1 : 1.45)) continue
    p.taken = true
    p.takenAt = s.time
    if (p.kind === 'coin') s.coins += 1
    if (p.kind === 'crystal') s.crystals += 1
    if (p.kind === 'chest') {
      s.chests += 1
      s.coins += 15
    }
    if (p.kind === 'oxygen') {
      s.oxygen = Math.min(1, s.oxygen + OXYGEN_GAIN)
      gotAir = true
    } else gotItem = true
    if (p.kind === 'flag') {
      s.flag = true
      s.oxygen = 1
      if (s.phase === 'running' && s.hearts < BASE_HEARTS) s.hearts += 1
    }
    s.events.push(p.kind)
  }

  const before = s.oxygen
  s.oxygen = Math.max(0, s.oxygen - dt / s.def.air)
  if (before >= LOW_AIR && s.oxygen < LOW_AIR) s.events.push('lowair')
  // Leer heißt: ein Herz weg und wieder halb voll – nie sofort vorbei, nie zwei Herzen auf einmal, nie mehr im Ziel
  if (s.phase === 'running' && s.y < s.track.goalY && s.oxygen <= 0 && s.invulnerable <= 0) {
    s.events.push('noair')
    s.oxygen = 0.5
    hit(s)
  }

  if (s.phase === 'running' && s.y >= s.track.goalY) {
    s.phase = 'won'
    s.events.push('won')
  }
  s.machine = stepDiveMachine(
    s.machine,
    { pickup: gotItem, oxygen: gotAir, hit: s.events.includes('hit'), finished: s.phase === 'won' },
    dt,
  )
}

/**
 * Wie hoch steht Fynnox im Bild? So, dass zwischen ihm und den Knöpfen möglichst `VIEW_AHEAD` Meter zu sehen sind,
 * aber nie hinter der Anzeige oben.
 */
export function foxScreenY(w: number, h: number): number {
  const u = w / (HALF_WIDTH * 2)
  return Math.max(HUD_H, Math.min(h * 0.34, h - BUTTONS_H - VIEW_AHEAD * u - u))
}

export function diveMeters(s: DiveSim): number {
  return Math.min(s.def.goalM, Math.floor(s.y))
}
