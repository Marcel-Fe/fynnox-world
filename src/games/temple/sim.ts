import { createMachine, stepMachine, type CharMachine } from '../characterMachine.ts'

/** Welt-Einheiten: Höhe 1000, Boden-Oberkante bei GROUND. 50 Einheiten = 1 Meter. */
export const GROUND = 780
export const UNITS_PER_M = 50
export const GOAL_M = 400
export const GOAL_X = GOAL_M * UNITS_PER_M

export const GRAVITY = 3300
export const JUMP_V = -1380
export const SLIDE_TIME = 0.62
const JUMP_BUFFER = 0.14
const COYOTE = 0.1
const INVULNERABLE = 1.3
const STUMBLE = 0.55

export const PLAYER_W = 62
export const PLAYER_H = 172
export const PLAYER_SLIDE_H = 80

export type HazardKind = 'spikes' | 'crate' | 'barrier' | 'gap'
export type PickupKind = 'coin' | 'crystal' | 'chest' | 'flag'

export interface Hazard {
  kind: HazardKind
  x: number
  w: number
  /** Kollisionsbox oben/unten (Welt-y); bei gap ungenutzt */
  top: number
  bottom: number
}

export interface Pickup {
  kind: PickupKind
  x: number
  y: number
  r: number
  taken: boolean
  /** Sekunden seit dem Einsammeln (für Effekte) */
  takenAt: number
}

export interface Level {
  hazards: Hazard[]
  pickups: Pickup[]
}

// ---------- Streckenbau ----------

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hazard(kind: HazardKind, x: number): Hazard {
  switch (kind) {
    case 'spikes':
      return { kind, x, w: 128, top: GROUND - 52, bottom: GROUND }
    case 'crate':
      return { kind, x, w: 104, top: GROUND - 104, bottom: GROUND }
    case 'barrier':
      // hohes Tor mit Balken: nur unten durch (Rutschen) passierbar
      return { kind, x, w: 150, top: GROUND - 420, bottom: GROUND - 96 }
    case 'gap':
      return { kind, x, w: 230, top: GROUND, bottom: GROUND + 400 }
  }
}

function coin(x: number, y: number): Pickup {
  return { kind: 'coin', x, y, r: 30, taken: false, takenAt: 0 }
}

/** Münzbogen über einem Hindernis (folgt grob der Sprungkurve). */
function arc(centerX: number, n = 5, height = 230): Pickup[] {
  const out: Pickup[] = []
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : (i / (n - 1)) * 2 - 1
    out.push(coin(centerX + t * 190, GROUND - 90 - height * (1 - t * t)))
  }
  return out
}

export function speedAt(x: number): number {
  const p = Math.min(1, Math.max(0, x / GOAL_X))
  return 440 + 190 * p
}

type Pattern = 'spikes' | 'crate' | 'barrier' | 'gap' | 'crystal' | 'coins'
/** Jede Art kommt regelmäßig dran; Reihenfolge wird pro Durchgang gemischt. */
const PATTERN_BAG: Pattern[] = ['spikes', 'spikes', 'crate', 'crate', 'barrier', 'barrier', 'gap', 'gap', 'crystal', 'coins']

function shuffle<T>(list: T[], rng: () => number): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

export function buildLevel(seed: number): Level {
  const rng = mulberry32(seed)
  const hazards: Hazard[] = []
  const pickups: Pickup[] = []
  let x = 1300
  const chestAt = [GOAL_X * 0.3, GOAL_X * 0.72]
  let flagPlaced = false
  let bag: Pattern[] = []

  // Startgerade mit ein paar Münzen zum Warmwerden
  for (let i = 0; i < 5; i++) pickups.push(coin(700 + i * 90, GROUND - 70))

  while (x < GOAL_X - 900) {
    if (!flagPlaced && x > GOAL_X * 0.5) {
      pickups.push({ kind: 'flag', x, y: GROUND, r: 70, taken: false, takenAt: 0 })
      flagPlaced = true
      x += 420
      continue
    }
    const chestIdx = chestAt.findIndex((c) => c > 0 && x > c)
    if (chestIdx >= 0) {
      pickups.push({ kind: 'chest', x, y: GROUND, r: 60, taken: false, takenAt: 0 })
      chestAt[chestIdx] = -1
      x += 380
      continue
    }

    if (bag.length === 0) bag = shuffle([...PATTERN_BAG], rng)
    let pattern = bag.pop()!
    // Lücken erst nach der Aufwärmphase
    if (pattern === 'gap' && x < GOAL_X * 0.12) pattern = 'spikes'
    if (pattern === 'spikes') {
      hazards.push(hazard('spikes', x))
      pickups.push(...arc(x + 64))
    } else if (pattern === 'crate') {
      hazards.push(hazard('crate', x))
      pickups.push(...arc(x + 52, 5, 260))
    } else if (pattern === 'barrier') {
      hazards.push(hazard('barrier', x))
      for (let i = 0; i < 4; i++) pickups.push(coin(x - 60 + i * 90, GROUND - 48))
    } else if (pattern === 'gap') {
      hazards.push(hazard('gap', x))
      pickups.push(...arc(x + 115, 5, 200))
    } else if (pattern === 'crystal') {
      // Kristall hoch oben – nur mit Sprung erreichbar
      pickups.push({ kind: 'crystal', x: x + 60, y: GROUND - 300, r: 40, taken: false, takenAt: 0 })
      pickups.push(coin(x - 120, GROUND - 70), coin(x + 240, GROUND - 70))
    } else {
      for (let i = 0; i < 6; i++) pickups.push(coin(x + i * 80, GROUND - 70))
    }
    // Abstand wächst mit dem Tempo, damit jede Stelle fair bleibt
    x += speedAt(x) * (0.95 + rng() * 0.45) + 220
  }
  return { hazards, pickups }
}

// ---------- Laufende Partie ----------

export interface Input {
  jump: boolean
  slide: boolean
}

export type Phase = 'ready' | 'running' | 'won' | 'caught'

export interface Sim {
  phase: Phase
  level: Level
  time: number
  x: number
  y: number
  vy: number
  onGround: boolean
  airTime: number
  slideLeft: number
  jumpBuffer: number
  invulnerable: number
  stumble: number
  hearts: number
  coins: number
  crystals: number
  chests: number
  flag: boolean
  falling: boolean
  /** Ereignisse dieses Ticks für Ton, Partikel und Bildschirmwackeln */
  events: SimEvent[]
  machine: CharMachine
  hitThisTick: boolean
}

export type SimEvent = 'jump' | 'slide' | 'land' | 'coin' | 'crystal' | 'chest' | 'flag' | 'hit' | 'won' | 'caught'

export const PLAYER_SCREEN_X = 0.36 // Anteil der Bildschirmbreite

export function createSim(seed: number): Sim {
  return {
    phase: 'ready',
    level: buildLevel(seed),
    time: 0,
    x: 0,
    y: GROUND,
    vy: 0,
    onGround: true,
    airTime: 0,
    slideLeft: 0,
    jumpBuffer: 0,
    invulnerable: 0,
    stumble: 0,
    hearts: 3,
    coins: 0,
    crystals: 0,
    chests: 0,
    flag: false,
    falling: false,
    events: [],
    machine: createMachine(),
    hitThisTick: false,
  }
}

export function playerBox(s: Sim) {
  const h = s.slideLeft > 0 && s.onGround ? PLAYER_SLIDE_H : PLAYER_H
  return { left: s.x - PLAYER_W / 2, right: s.x + PLAYER_W / 2, top: s.y - h, bottom: s.y }
}

function overGap(s: Sim): Hazard | undefined {
  // Über einer Lücke steht man erst, wenn der ganze Fuß drüber ist (verzeiht knappe Sprünge)
  return s.level.hazards.find((h) => h.kind === 'gap' && s.x - 18 > h.x && s.x + 18 < h.x + h.w)
}

function hit(s: Sim) {
  if (s.invulnerable > 0) return
  s.hearts -= 1
  s.invulnerable = INVULNERABLE
  s.stumble = STUMBLE
  s.events.push('hit')
  s.hitThisTick = true
  if (s.hearts <= 0) {
    s.phase = 'caught'
    s.events.push('caught')
  }
}

export function tick(s: Sim, input: Input, dt: number): void {
  s.events = []
  s.hitThisTick = false
  if (s.phase === 'ready') {
    if (input.jump || input.slide) s.phase = 'running'
    else {
      s.machine = stepMachine(s.machine, { onGround: true, vy: 0, sliding: false, running: false, hit: false, finished: false }, dt)
      return
    }
  }
  if (s.phase !== 'running') {
    s.machine = stepMachine(s.machine, { onGround: true, vy: 0, sliding: false, running: true, hit: false, finished: s.phase === 'won' }, dt)
    return
  }

  s.time += dt
  s.invulnerable = Math.max(0, s.invulnerable - dt)
  s.stumble = Math.max(0, s.stumble - dt)
  s.jumpBuffer = input.jump ? JUMP_BUFFER : Math.max(0, s.jumpBuffer - dt)

  const speed = speedAt(s.x) * (s.stumble > 0 ? 0.6 : 1)
  s.x += speed * dt

  // Rutschen
  if (input.slide && s.onGround && s.slideLeft <= 0) {
    s.slideLeft = SLIDE_TIME
    s.events.push('slide')
  }
  if (input.slide && !s.onGround) s.vy = Math.max(s.vy, 900) // schnell runter
  s.slideLeft = Math.max(0, s.slideLeft - dt)

  // Springen (mit Puffer und „Coyote-Zeit“ an Kanten)
  const canJump = s.onGround || (s.airTime < COYOTE && s.vy >= 0 && !s.falling)
  if (s.jumpBuffer > 0 && canJump) {
    s.vy = JUMP_V
    s.onGround = false
    s.slideLeft = 0
    s.jumpBuffer = 0
    s.airTime = COYOTE
    s.events.push('jump')
  }

  // Schwerkraft
  const gap = overGap(s)
  if (!s.onGround || gap) {
    s.vy += GRAVITY * dt
    s.y += s.vy * dt
    s.airTime += dt
    if (s.y >= GROUND && !gap && !s.falling) {
      s.y = GROUND
      s.vy = 0
      s.onGround = true
      s.airTime = 0
      s.events.push('land')
    } else {
      s.onGround = false
      if (gap && s.y > GROUND + 6) s.falling = true
    }
  }

  // In die Lücke gefallen: Treffer, danach hinter der Lücke weiter
  if (s.falling && s.y > GROUND + 260) {
    const g = s.level.hazards.find((h) => h.kind === 'gap' && s.x > h.x - 40 && s.x < h.x + h.w + 60)
    hit(s)
    if (g) s.x = g.x + g.w + 40
    s.y = GROUND
    s.vy = 0
    s.onGround = true
    s.falling = false
    s.airTime = 0
  }

  // Hindernisse
  const box = playerBox(s)
  for (const h of s.level.hazards) {
    if (h.kind === 'gap' || h.x > box.right + 10 || h.x + h.w < box.left - 10) continue
    const overlap = box.right > h.x + 10 && box.left < h.x + h.w - 10 && box.bottom > h.top + 6 && box.top < h.bottom
    if (overlap) hit(s)
  }

  // Sammelobjekte
  for (const p of s.level.pickups) {
    if (p.taken || p.x > box.right + 80 || p.x < box.left - 80) continue
    const cx = Math.max(box.left, Math.min(p.x, box.right))
    const cy = Math.max(box.top, Math.min(p.y - (p.kind === 'chest' || p.kind === 'flag' ? p.r : 0), box.bottom))
    const py = p.kind === 'chest' || p.kind === 'flag' ? p.y - p.r : p.y
    const dx = p.x - cx
    const dy = py - cy
    if (dx * dx + dy * dy > p.r * p.r) continue
    p.taken = true
    p.takenAt = s.time
    if (p.kind === 'coin') s.coins += 1
    if (p.kind === 'crystal') s.crystals += 1
    if (p.kind === 'chest') {
      s.chests += 1
      s.coins += 15
    }
    if (p.kind === 'flag') {
      s.flag = true
      if (s.hearts < 3) s.hearts += 1
    }
    s.events.push(p.kind)
  }

  if (s.phase === 'running' && s.x >= GOAL_X) {
    s.phase = 'won'
    s.events.push('won')
  }

  s.machine = stepMachine(
    s.machine,
    {
      onGround: s.onGround,
      vy: s.vy,
      sliding: s.slideLeft > 0,
      running: true,
      hit: s.hitThisTick,
      finished: s.phase === 'won',
    },
    dt,
  )
}

export function meters(s: Sim): number {
  return Math.min(GOAL_M, Math.floor(s.x / UNITS_PER_M))
}

/** Was die Partie dem Spielstand gutschreibt. Auch bei „Erwischt!“ bleibt alles Gesammelte. */
export function runReward(s: Sim) {
  const won = s.phase === 'won'
  const m = meters(s)
  return {
    coins: s.coins + (won ? 30 : 0) + Math.floor(m / 100) * 5,
    crystals: s.crystals + (won ? 2 : 0),
    xp: 20 + Math.floor(m / 10) + (won ? 30 : 0),
    energy: won ? 1 : 0,
    chests: s.chests,
  }
}
