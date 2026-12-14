/**
 * Spielt wie ein Mensch statt wie ein Computer: tippt mal zu früh, mal zu spät,
 * verschläft ab und zu ein Hindernis. Damit wird geprüft, ob man wirklich weiterkommt.
 */
import { BASE_HEARTS, bonusHearts, newProgress, recordFail, recordWin, starsForHits, type GameId } from '../src/games/levels.ts'
import { mulberry32 } from '../src/games/rng.ts'
import { createHover, hoverMeters, speedAt as hoverSpeed, tickHover, type Lane } from '../src/games/hover/sim.ts'
import {
  FOX,
  HALF_WIDTH,
  JELLY_R,
  SWIM_LIMIT,
  VIEW_AHEAD,
  blockedSpan,
  createDive,
  diveMeters,
  jellyX,
  tickDive,
  type Hazard,
} from '../src/games/dive/sim.ts'
import { createSim, meters, speedAt, viewAhead, tick, type StartOptions } from '../src/games/temple/sim.ts'

export interface Skill {
  name: string
  /** Streuung beim Tippen in Sekunden */
  jitter: number
  /** Anteil ganz verpasster Hindernisse */
  miss: number
  /** Zeit vom Sehen bis zum Tippen in Sekunden */
  react: number
}

export const SKILLS: Skill[] = [
  { name: 'geübt', jitter: 0.05, miss: 0.02, react: 0.3 },
  { name: 'normal', jitter: 0.09, miss: 0.05, react: 0.4 },
  { name: 'Kind', jitter: 0.14, miss: 0.1, react: 0.55 },
]

export function gauss(rng: () => number): number {
  return Math.sqrt(-2 * Math.log(rng() + 1e-9)) * Math.cos(2 * Math.PI * rng())
}

const DT = 1 / 120
/** angestrebter Vorlauf in Sekunden bis zur Vorderkante */
const IDEAL = { spikes: 0.22, crate: 0.22, gap: 0.16, barrier: 0.2 }

export function playTemple(level: number, skill: Skill, seed: number, opts: StartOptions = {}) {
  const rng = mulberry32(seed * 7919 + level)
  const s = createSim(level, opts)
  const plan = s.level.hazards
    .filter((h) => h.x > s.x)
    .map((h) => ({ h, off: gauss(rng) * skill.jitter, skip: rng() < skill.miss, seen: -1, done: false }))
  const hitsBy: Record<string, number> = {}
  tick(s, { jump: true, slide: false }, DT)
  for (let n = 0; s.phase === 'running' && n < 120 * 200; n++) {
    const v = speedAt(s.x, s.def)
    let jump = false
    let slide = false
    for (const p of plan) {
      if (p.done) continue
      // Erst sehen, dann reagieren – auf dem Handy ragt die Strecke nur ein Stück ins Bild
      if (p.seen < 0 && p.h.x - s.x < viewAhead()) p.seen = s.time
      if (p.seen < 0 || s.time - p.seen < skill.react) continue
      if (p.h.x - s.x - 31 > v * (IDEAL[p.h.kind] + p.off)) continue
      p.done = true
      if (p.skip) continue
      if (p.h.kind === 'barrier') slide = true
      else jump = true
    }
    tick(s, { jump, slide }, DT)
    if (s.events.includes('hit')) {
      const near = s.level.hazards.reduce((a, b) => (Math.abs(b.x - s.x) < Math.abs(a.x - s.x) ? b : a))
      hitsBy[near.kind] = (hitsBy[near.kind] ?? 0) + 1
    }
  }
  return { won: s.phase === 'won', m: meters(s), hits: s.hits, flag: s.flag, time: s.time, hitsBy }
}

/** Schaut etwa eine Sekunde voraus, wischt auf eine freie Spur, springt über Hürden. */
export function playHover(level: number, skill: Skill, seed: number, opts: StartOptions = {}) {
  const rng = mulberry32(seed * 6101 + level)
  const s = createHover(level, opts)
  const rows = [...new Set(s.track.obstacles.map((o) => o.z))]
    .filter((z) => z > s.z)
    .map((z) => ({
      z,
      list: s.track.obstacles.filter((o) => o.z === z),
      look: 1 + gauss(rng) * skill.jitter * 1.5,
      jumpAt: 0.34 + gauss(rng) * skill.jitter,
      skip: rng() < skill.miss,
      steered: false,
      jumped: false,
    }))
  const hitsBy: Record<string, number> = {}
  let target: Lane = 0
  let wait = 0
  tickHover(s, { left: false, right: false, jump: true }, DT)
  for (let n = 0; s.phase === 'running' && n < 120 * 200; n++) {
    const v = hoverSpeed(s.z, s.def) * (s.boost > 0 ? 1.45 : 1)
    let jump = false
    for (const r of rows) {
      const left = (r.z - s.z) / v
      if (r.skip || left < 0) continue
      if (!r.steered && left < r.look) {
        r.steered = true
        const blocked = (l: Lane) => r.list.some((o) => o.kind === 'block' && o.lane === l)
        if (blocked(target)) {
          const free = ([-1, 0, 1] as Lane[]).filter((l) => !blocked(l)).sort((a, b) => Math.abs(a - target) - Math.abs(b - target))
          target = free[0]
          wait = 0.08 + Math.abs(gauss(rng)) * skill.jitter
        }
      }
      if (!r.jumped && left < r.jumpAt) {
        r.jumped = true
        jump = r.list.some((o) => o.kind === 'laser' || (o.kind === 'hurdle' && o.lane === target))
      }
    }
    // ein Finger: zwischen zwei Wischern vergeht Zeit
    wait -= DT
    let left = false
    let right = false
    if (s.lane !== target && wait <= 0 && !jump) {
      left = target < s.lane
      right = !left
      wait = 0.2 + Math.abs(gauss(rng)) * skill.jitter
    }
    tickHover(s, { left, right, jump }, DT)
    if (s.events.includes('hit')) {
      const near = s.track.obstacles.reduce((a, b) => (Math.abs(b.z - s.z) < Math.abs(a.z - s.z) ? b : a))
      hitsBy[near.kind] = (hitsBy[near.kind] ?? 0) + 1
    }
  }
  return { won: s.phase === 'won', m: hoverMeters(s), hits: s.hits, flag: s.flag, time: s.time, hitsBy }
}

/**
 * Taucht mit den Pfeilknöpfen: sieht eine Reihe erst, wenn sie im Bild ist, braucht Zeit zum Reagieren,
 * drückt und lässt ungenau los, verschläft manche Reihe und lässt sich von Kristallen locken.
 * Quallen schätzt er nach ihrer jetzigen Lage ein – nicht nach dem Weg, den das Spiel kennt.
 */
export function playDive(level: number, skill: Skill, seed: number, opts: StartOptions = {}) {
  const rng = mulberry32(seed * 5227 + level)
  const s = createDive(level, opts)
  const rows = [...new Set(s.track.hazards.map((h) => h.y))]
    .filter((y) => y > s.y)
    .map((y) => ({
      y,
      list: s.track.hazards.filter((h) => h.y === y),
      skip: rng() < skill.miss,
      off: gauss(rng) * skill.jitter * 2,
      seen: -1,
    }))
  const extras = s.track.pickups
    .filter((p) => p.kind !== 'coin' && p.kind !== 'flag' && !p.taken)
    .map((p) => ({ p, skip: rng() < skill.miss * 2 + (p.kind === 'crystal' ? 0.3 : 0) }))
  const hitsBy: Record<string, number> = {}
  let key = 0
  let wish = 0
  let wait = 0
  let think = 0
  let goTo = 0
  const span = (h: Hazard): [number, number] => {
    if (h.kind !== 'jelly') return blockedSpan(h)
    const x = jellyX(h, s.time)
    return [x - JELLY_R - 0.4, x + JELLY_R + 0.4]
  }
  tickDive(s, { steer: 0, target: 0 }, DT)
  for (let n = 0; s.phase === 'running' && n < 120 * 200; n++) {
    think -= DT
    if (think <= 0) {
      think = skill.react * 0.5
      for (const r of rows) if (r.seen < 0 && r.y - s.y < VIEW_AHEAD) r.seen = s.time
      const row = rows.find((r) => r.y > s.y - 1.2 && !r.skip)
      const known = row && row.seen >= 0 && s.time - row.seen >= skill.react
      if (known) {
        const free: [number, number][] = []
        let from = -HALF_WIDTH
        for (const [a, b] of row.list.map(span).sort((p, q) => p[0] - q[0])) {
          if (a > from) free.push([from, a])
          from = Math.max(from, b)
        }
        if (from < HALF_WIDTH) free.push([from, HALF_WIDTH])
        const spots = free
          .map(([a, b]) => [Math.max(a, -SWIM_LIMIT - FOX.w), Math.min(b, SWIM_LIMIT + FOX.w)])
          .filter(([a, b]) => b - a > 2 * FOX.w + 0.9)
          // so weit wie nötig, aber mit Abstand zum Rand
          .map(([a, b]) => {
            const room = Math.min((b - a) / 2, FOX.w + 0.9)
            return Math.max(a + room, Math.min(b - room, s.x)) + row.off
          })
          .sort((p, q) => Math.abs(p - s.x) - Math.abs(q - s.x))
        if (spots.length) goTo = spots[0]
      }
      const bait = extras.find((e) => !e.skip && !e.p.taken && e.p.y > s.y + 0.5)
      if (bait && bait.p.y - s.y < VIEW_AHEAD * 0.8 && (!row || bait.p.y < row.y)) goTo = bait.p.x + gauss(rng) * skill.jitter * 2
    }
    // Loslassen etwas vor dem Ziel – mit Streuung, also mal zu früh und mal zu spät
    const gap = goTo - s.x - s.vx * 0.12
    const next = Math.abs(gap) < 0.35 + skill.jitter ? 0 : Math.sign(gap)
    if (next !== wish) {
      wish = next
      wait = Math.max(0, 0.06 + gauss(rng) * skill.jitter * 0.6)
    }
    wait -= DT
    if (wait <= 0) key = wish
    tickDive(s, { steer: key, target: null }, DT)
    if (s.events.includes('hit')) {
      const near = s.track.hazards.reduce((a, b) => (Math.abs(b.y - s.y) < Math.abs(a.y - s.y) ? b : a))
      const why = s.events.includes('noair') ? 'air' : near.kind
      hitsBy[why] = (hitsBy[why] ?? 0) + 1
    }
  }
  return { won: s.phase === 'won', m: diveMeters(s), hits: s.hits, flag: s.flag, time: s.time, hitsBy }
}

export interface PlayResult {
  won: boolean
  m: number
  hits: number
  flag: boolean
  time: number
  hitsBy: Record<string, number>
}

export const PLAY: Record<GameId, (level: number, skill: Skill, seed: number, opts?: StartOptions) => PlayResult> = {
  temple: playTemple,
  hover: playHover,
  dive: playDive,
}

/** Versuche, bis das Level geschafft ist – mit Hilfsherzen und Weiterspielen ab der Fahne. */
export function attemptsToClear(game: GameId, level: number, skill: Skill, seed: number, max = 30): number {
  let progress = newProgress()
  let fromFlag = false
  for (let n = 1; n <= max; n++) {
    const r = PLAY[game](level, skill, seed * 100 + n, { hearts: BASE_HEARTS + bonusHearts(progress, level), fromFlag })
    if (r.won) {
      progress = recordWin(progress, level, starsForHits(r.hits, fromFlag)).progress
      return n
    }
    progress = recordFail(progress, level)
    fromFlag = r.flag
  }
  return max + 1
}
