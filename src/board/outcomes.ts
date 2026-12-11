import type { Reward } from '../state/types.ts'
import type { Field, MinigameId, TrapKind } from './board.ts'

export type Rng = () => number

export interface EventCard {
  id: string
  title: string
  text: string
  icon: 'gift' | 'crystal' | 'map' | 'energy' | 'wind' | 'mud' | 'bridge'
  reward?: Reward
  /** + vorwärts, − rückwärts */
  move?: number
}

export const EVENT_CARDS: (EventCard & { weight: number })[] = [
  { id: 'tailwind', weight: 3, title: 'Rückenwind!', text: 'Eine warme Brise trägt dich 2 Felder weiter.', icon: 'wind', move: 2 },
  { id: 'coins', weight: 4, title: 'Glänzender Fund', text: 'Unter einem Stein liegen verlorene Pfoten-Münzen.', icon: 'gift', reward: { coins: 25, xp: 10 } },
  { id: 'vein', weight: 3, title: 'Kristallader', text: 'In der Felswand funkelt es lila!', icon: 'crystal', reward: { crystals: 2, xp: 10 } },
  { id: 'map', weight: 2, title: 'Kartenstück!', text: 'Ein Stück der alten Schatzkarte – sammle sie alle.', icon: 'map', reward: { mapPieces: 1, xp: 15 } },
  { id: 'trader', weight: 2, title: 'Freundlicher Händler', text: 'Ein Wanderer schenkt dir einen Energie-Snack.', icon: 'energy', reward: { energy: 1, xp: 5 } },
  { id: 'shortcut', weight: 2, title: 'Abkürzung', text: 'Über die Hängebrücke geht es 3 Felder schneller.', icon: 'bridge', move: 3 },
  { id: 'mud', weight: 2, title: 'Matschpfütze', text: 'Platsch! Du rutschst 1 Feld zurück.', icon: 'mud', move: -1 },
]

export type Outcome =
  | { kind: 'reward'; title: string; text: string; icon: 'coin' | 'chest' | 'crystal' | 'star'; reward: Reward }
  | { kind: 'courage'; title: string; text: string; trap?: TrapKind; difficulty: number; win: Reward; failBack: number }
  | { kind: 'event'; card: EventCard }
  | { kind: 'bonus'; reward: Reward }
  | { kind: 'minigame'; game: MinigameId }
  | { kind: 'goal' }
  | { kind: 'none' }

function pick<T extends { weight: number }>(list: T[], rng: Rng): T {
  const total = list.reduce((a, b) => a + b.weight, 0)
  let roll = rng() * total
  for (const item of list) {
    roll -= item.weight
    if (roll < 0) return item
  }
  return list[list.length - 1]
}

const TRAP_TEXT: Record<TrapKind, { title: string; text: string }> = {
  spikes: { title: 'Stachelfalle!', text: 'Spring im richtigen Moment über die Stacheln.' },
  lava: { title: 'Lava-Abschnitt!', text: 'Heiß! Erwisch den sicheren Stein.' },
  bridge: { title: 'Brüchige Brücke!', text: 'Die Bretter knacken – schnell und mutig rüber!' },
}

export function resolveField(field: Field, rng: Rng): Outcome {
  switch (field.type) {
    case 'start':
      return { kind: 'none' }
    case 'normal':
      return { kind: 'reward', title: 'Pfoten-Münzen', text: 'Ein paar Münzen am Wegesrand.', icon: 'coin', reward: { coins: 5 + Math.floor(rng() * 6), xp: 5 } }
    case 'treasure': {
      const coins = 25 + Math.floor(rng() * 36)
      const map = rng() < 0.25 ? 1 : 0
      return {
        kind: 'reward',
        title: 'Schatztruhe!',
        text: map ? 'Münzen – und ein Kartenstück!' : 'Die Truhe ist voller Münzen.',
        icon: 'chest',
        reward: { coins, mapPieces: map, chests: 1, xp: 20 },
      }
    }
    case 'crystal':
      return { kind: 'reward', title: 'Kristallfeld', text: 'Lila Kristalle funkeln im Licht.', icon: 'crystal', reward: { crystals: 3, xp: 10 } }
    case 'event': {
      const { weight: _w, ...card } = pick(EVENT_CARDS, rng)
      return { kind: 'event', card }
    }
    case 'danger':
      return {
        kind: 'courage',
        title: 'Achtung, Gefahr!',
        text: 'Ein rollender Felsen! Tipp im richtigen Moment, um auszuweichen.',
        difficulty: 1,
        win: { crystals: 2, xp: 20 },
        failBack: 1,
      }
    case 'trap': {
      const t = TRAP_TEXT[field.trap ?? 'spikes']
      return { kind: 'courage', title: t.title, text: t.text, trap: field.trap, difficulty: 2, win: { coins: 15, xp: 30 }, failBack: 2 }
    }
    case 'bonus':
      return { kind: 'bonus', reward: { coins: 10, xp: 10 } }
    case 'minigame':
      return { kind: 'minigame', game: field.game ?? 'temple' }
    case 'goal':
      return { kind: 'goal' }
  }
}

/** Belohnung beim Erreichen des Regionsziels. */
export function goalReward(regionIdx: number): Reward {
  return { coins: 100 + regionIdx * 50, crystals: 10 + regionIdx * 2, worldTokens: 1, chests: 1, xp: 60 }
}

/**
 * Mut-Probe: Zeiger pendelt 0..1..0. Treffer, wenn er beim Tippen in der
 * grünen Zone liegt. Schwierigkeit verkleinert die Zone und beschleunigt.
 */
export function courageZone(difficulty: number): { start: number; end: number; speed: number } {
  const width = difficulty >= 2 ? 0.2 : 0.28
  const start = 0.5 - width / 2 + (difficulty >= 2 ? 0.12 : 0)
  return { start, end: start + width, speed: difficulty >= 2 ? 1.25 : 0.9 }
}

export function needleAt(tSeconds: number, speed: number): number {
  const p = (tSeconds * speed) % 2
  return p <= 1 ? p : 2 - p
}

export function courageHit(tSeconds: number, difficulty: number): boolean {
  const z = courageZone(difficulty)
  const n = needleAt(tSeconds, z.speed)
  return n >= z.start && n <= z.end
}
