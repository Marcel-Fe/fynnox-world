import { BASE_HEARTS } from '../levels.ts'
import { mulberry32, shuffle } from '../rng.ts'
import { HOVER_LEVELS, type HoverLevel, type RowKind } from './levels.ts'
import { createHoverMachine, stepHoverMachine, type HoverMachine } from './machine.ts'

/** Maße in Metern: z = Strecke nach vorn, x = Spur (−1 | 0 | 1), y = Höhe über der Straße */
export type Lane = -1 | 0 | 1
export const LANES: Lane[] = [-1, 0, 1]

const JUMP_TIME = 0.8
const JUMP_H = 1.6
export const GRAVITY = (8 * JUMP_H) / (JUMP_TIME * JUMP_TIME)
export const JUMP_V = (GRAVITY * JUMP_TIME) / 2
/** Spurwechsel: Spuren pro Sekunde */
const LANE_SPEED = 6.5
/** Zu früh gedrückt zählt trotzdem */
const JUMP_BUFFER = 0.25
const INVULNERABLE = 1.6
const STUMBLE = 0.5
export const BOOST_TIME = 3
const BOOST_FACTOR = 1.45
/** So hoch muss Fynnox über Hürde oder Laser sein */
const CLEAR_H = 0.42
/** Breite der Trefferfläche in Spuren – kleiner als eine Spur, knapp daneben ist daneben */
const HIT_W = 0.52
const HIT_DEPTH = 0.55

export type ObstacleKind = 'block' | 'hurdle' | 'laser'
export type PickupKind = 'coin' | 'crystal' | 'boost' | 'chest' | 'flag'

export interface Obstacle {
  kind: ObstacleKind
  z: number
  /** laser: 0, gilt für alle Spuren */
  lane: Lane
  /** im Boost weggeschleudert (Zeitpunkt) oder −1 */
  smashedAt: number
}

export interface Pickup {
  kind: PickupKind
  z: number
  lane: Lane
  y: number
  taken: boolean
  takenAt: number
}

export interface Track {
  goalZ: number
  obstacles: Obstacle[]
  pickups: Pickup[]
}

export function speedAt(z: number, def: HoverLevel): number {
  const p = Math.min(1, Math.max(0, z / def.goalM))
  return def.v0 + (def.v1 - def.v0) * p
}

/** Jedes Level hat immer dieselbe Strecke. In jeder Reihe gibt es einen Weg durch. */
export function buildTrack(level: number): Track {
  const def = HOVER_LEVELS[level - 1]
  const rng = mulberry32(level * 733 + 5)
  const obstacles: Obstacle[] = []
  const pickups: Pickup[] = []
  const put = (kind: PickupKind, z: number, lane: Lane, y = 0.5) => pickups.push({ kind, z, lane, y, taken: false, takenAt: 0 })
  const block = (kind: ObstacleKind, z: number, lane: Lane) => obstacles.push({ kind, z, lane, smashedAt: -1 })
  const line = (z: number, lane: Lane, n: number, gap = 2.2) => {
    for (let i = 0; i < n; i++) put('coin', z + i * gap, lane)
  }
  /** Münzbogen über einer Hürde: zeigt, wo und wie man springt */
  const arc = (z: number, lane: Lane, v: number) => {
    for (let i = -2; i <= 2; i++) {
      const t = i / 2.6
      put('coin', z + t * v * (JUMP_TIME / 2), lane, 0.5 + JUMP_H * 0.85 * (1 - t * t))
    }
  }

  line(12, 0, 5)
  const boostAt = [0.28, 0.66].map((p) => p * def.goalM)
  const chestAt = [0.4, 0.84].map((p) => p * def.goalM)
  let flagAt = def.goalM * 0.5
  let bag: RowKind[] = []
  let free: Lane = 0
  let z = 42
  while (z < def.goalM - 22) {
    const v = speedAt(z, def)
    if (flagAt > 0 && z > flagAt) {
      put('flag', z, 0, 0)
      flagAt = 0
      z += v * 0.9
      continue
    }
    if (bag.length === 0) bag = shuffle(def.rows.flatMap((r) => [r, r]), rng)
    const row = bag.pop()!
    const lanes = shuffle([...LANES], rng)
    if (row === 'one') {
      block('block', z, lanes[0])
      free = lanes[1]
      line(z - 4, free, 5)
    } else if (row === 'two') {
      block('block', z, lanes[0])
      block('block', z, lanes[1])
      free = lanes[2]
      line(z - 4, free, 5)
    } else if (row === 'hurdle') {
      block('hurdle', z, lanes[0])
      if (rng() < 0.6) block('hurdle', z, lanes[1])
      free = lanes[0]
      arc(z, free, v)
    } else if (row === 'squeeze') {
      block('block', z, lanes[0])
      block('block', z, lanes[1])
      block('hurdle', z, lanes[2])
      free = lanes[2]
      arc(z, free, v)
    } else {
      block('laser', z, 0)
      arc(z, free, v)
    }

    const step = v * (def.rest + rng() * 0.35)
    // Extras liegen mittig zwischen zwei Reihen, nie direkt vor einem Hindernis
    const mid = z + step * 0.55
    const extra = LANES[Math.floor(rng() * 3)]
    if (boostAt.length && mid > boostAt[0]) {
      put('boost', mid, free, 0.7)
      boostAt.shift()
    } else if (chestAt.length && mid > chestAt[0]) {
      put('chest', mid, free, 0)
      chestAt.shift()
    } else if (rng() < 0.4) put('crystal', mid, extra, 0.7)
    z += step
  }
  return { goalZ: def.goalM, obstacles, pickups }
}

export interface Input {
  left: boolean
  right: boolean
  jump: boolean
}

export type Phase = 'ready' | 'running' | 'won' | 'caught'
export type HoverEvent = 'jump' | 'land' | 'steer' | 'coin' | 'crystal' | 'boost' | 'chest' | 'flag' | 'smash' | 'hit' | 'won' | 'caught'

export interface HoverSim {
  phase: Phase
  def: HoverLevel
  track: Track
  startZ: number
  time: number
  z: number
  /** Zielspur und tatsächliche Lage dazwischen */
  lane: Lane
  x: number
  y: number
  vy: number
  onGround: boolean
  jumpBuffer: number
  boost: number
  invulnerable: number
  stumble: number
  hearts: number
  hits: number
  coins: number
  crystals: number
  chests: number
  flag: boolean
  events: HoverEvent[]
  machine: HoverMachine
}

export interface StartOptions {
  hearts?: number
  fromFlag?: boolean
}

export function createHover(levelNo: number, opts: StartOptions = {}): HoverSim {
  const track = buildTrack(levelNo)
  const flagZ = track.pickups.find((p) => p.kind === 'flag')?.z ?? 0
  const startZ = opts.fromFlag ? flagZ : 0
  for (const p of track.pickups) if (p.z <= startZ) p.taken = true
  return {
    phase: 'ready',
    def: HOVER_LEVELS[levelNo - 1],
    track,
    startZ,
    time: 0,
    z: startZ,
    lane: 0,
    x: 0,
    y: 0,
    vy: 0,
    onGround: true,
    jumpBuffer: 0,
    boost: 0,
    invulnerable: 0,
    stumble: 0,
    hearts: opts.hearts ?? BASE_HEARTS,
    hits: 0,
    coins: 0,
    crystals: 0,
    chests: 0,
    flag: startZ > 0,
    events: [],
    machine: createHoverMachine(),
  }
}

function hit(s: HoverSim) {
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

function clampLane(n: number): Lane {
  return Math.max(-1, Math.min(1, n)) as Lane
}

export function tickHover(s: HoverSim, input: Input, dt: number): void {
  s.events = []
  if (s.phase === 'ready' && (input.left || input.right || input.jump)) s.phase = 'running'
  if (s.phase !== 'running') {
    s.machine = stepHoverMachine(s.machine, { onGround: true, steer: 0, boosting: false, hit: false, finished: s.phase === 'won' }, dt)
    return
  }

  s.time += dt
  s.invulnerable = Math.max(0, s.invulnerable - dt)
  s.stumble = Math.max(0, s.stumble - dt)
  s.boost = Math.max(0, s.boost - dt)
  // Nach dem Boost kurz geschützt weiterfahren, sonst kracht man sofort in die nächste Kiste
  if (s.boost > 0) s.invulnerable = Math.max(s.invulnerable, 0.8)
  s.z += speedAt(s.z, s.def) * (s.boost > 0 ? BOOST_FACTOR : 1) * (s.stumble > 0 ? 0.55 : 1) * dt

  const before = s.lane
  if (input.left) s.lane = clampLane(s.lane - 1)
  if (input.right) s.lane = clampLane(s.lane + 1)
  if (s.lane !== before) s.events.push('steer')
  const gap = s.lane - s.x
  const move = Math.min(Math.abs(gap), LANE_SPEED * dt) * Math.sign(gap)
  s.x += move

  s.jumpBuffer = input.jump ? JUMP_BUFFER : Math.max(0, s.jumpBuffer - dt)
  if (s.jumpBuffer > 0 && s.onGround) {
    s.vy = JUMP_V
    s.onGround = false
    s.jumpBuffer = 0
    s.events.push('jump')
  }
  if (!s.onGround) {
    s.vy -= GRAVITY * dt
    s.y += s.vy * dt
    if (s.y <= 0) {
      s.y = 0
      s.vy = 0
      s.onGround = true
      s.events.push('land')
    }
  }

  let wasHit = false
  for (const o of s.track.obstacles) {
    if (o.smashedAt >= 0 || Math.abs(o.z - s.z) > HIT_DEPTH) continue
    if (o.kind !== 'laser' && Math.abs(o.lane - s.x) > HIT_W) continue
    if (o.kind !== 'block' && s.y > CLEAR_H) continue
    if (s.boost > 0) {
      if (o.kind === 'laser') continue
      o.smashedAt = s.time
      s.events.push('smash')
      continue
    }
    if (s.invulnerable > 0) continue
    hit(s)
    wasHit = true
    break
  }

  for (const p of s.track.pickups) {
    if (p.taken || p.z > s.z + 1 || p.z < s.z - 1.2) continue
    // Im Boost zieht das Board Münzen aus allen Spuren an; die Fahne gilt immer
    const reach = p.kind === 'flag' || s.boost > 0 ? 9 : 0.62
    if (Math.abs(p.lane - s.x) > reach) continue
    if (p.kind !== 'flag' && p.kind !== 'chest' && s.boost <= 0 && Math.abs(p.y - 0.5 - s.y) > 1.15) continue
    p.taken = true
    p.takenAt = s.time
    if (p.kind === 'coin') s.coins += 1
    if (p.kind === 'crystal') s.crystals += 1
    if (p.kind === 'boost') s.boost = BOOST_TIME
    if (p.kind === 'chest') {
      s.chests += 1
      s.coins += 15
    }
    if (p.kind === 'flag') {
      s.flag = true
      if (s.hearts < BASE_HEARTS) s.hearts += 1
    }
    s.events.push(p.kind)
  }

  if (s.phase === 'running' && s.z >= s.track.goalZ) {
    s.phase = 'won'
    s.events.push('won')
  }
  s.machine = stepHoverMachine(
    s.machine,
    { onGround: s.onGround, steer: Math.abs(gap) > 0.05 ? Math.sign(gap) : 0, boosting: s.boost > 0, hit: wasHit, finished: s.phase === 'won' },
    dt,
  )
}

export function hoverMeters(s: HoverSim): number {
  return Math.min(s.def.goalM, Math.floor(s.z))
}
