import type { Outcome } from '../board/outcomes.ts'
import type { GameId, GameProgress } from '../games/levels.ts'

export type RegionId = 'city' | 'forest' | 'beach' | 'bay' | 'neon' | 'volcano' | 'snow'

export interface RegionProgress {
  unlocked: boolean
  completed: boolean
}

export interface Settings {
  sound: boolean
  haptics: boolean
}

export interface Collection {
  mapPieces: number
  worldTokens: number
  chestsOpened: number
  badges: RegionId[]
}

export interface DailyRewards {
  /** Kalendertag (YYYY-MM-DD) der letzten Abholung, leer = nie */
  lastClaimDay: string
  streak: number
}

export interface PlayerState {
  version: 2
  playerLevel: number
  xp: number
  coins: number
  crystals: number
  energy: number
  /** Zeitpunkt (ms), ab dem die nächste Energie nachläuft */
  energyUpdatedAt: number
  boardPosition: number
  /** Feldwirkung, die noch nicht abgeholt wurde – überlebt Schließen und Reiterwechsel */
  pending: Outcome | null
  /** nächster Wurf kostet keine Energie (Bonusfeld) */
  freeRoll: boolean
  /** wievielte Weltreise (nach allen Regionen geht es von vorn los) */
  journey: number
  games: Record<GameId, GameProgress>
  /** Beute einer unterbrochenen Partie; wird beim nächsten Öffnen gutgeschrieben */
  runLoot: Reward | null
  regionProgress: Record<RegionId, RegionProgress>
  unlockedCharacters: string[]
  outfits: { owned: string[]; equipped: string }
  collection: Collection
  dailyRewards: DailyRewards
  settings: Settings
  stats: { templeBest: number; templeRuns: number; hoverBest: number; hoverRuns: number }
}

export interface Reward {
  coins?: number
  crystals?: number
  xp?: number
  energy?: number
  mapPieces?: number
  worldTokens?: number
  chests?: number
}
