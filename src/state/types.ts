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
  version: 1
  playerLevel: number
  xp: number
  coins: number
  crystals: number
  energy: number
  /** Zeitpunkt (ms), ab dem die nächste Energie nachläuft */
  energyUpdatedAt: number
  boardPosition: number
  regionProgress: Record<RegionId, RegionProgress>
  unlockedCharacters: string[]
  outfits: { owned: string[]; equipped: string }
  collection: Collection
  dailyRewards: DailyRewards
  settings: Settings
  stats: { templeBest: number; templeRuns: number }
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
