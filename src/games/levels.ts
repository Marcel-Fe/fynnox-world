/** Level-Fortschritt, gilt für alle Minispiele gleich. Reine Regeln, ohne Browser testbar. */
export type GameId = 'temple' | 'hover' | 'dive'
export const GAME_IDS: GameId[] = ['temple', 'hover', 'dive']

export const LEVEL_COUNT = 12
/** So viele Herzen hat man normal; Hilfsherzen kommen obendrauf. */
export const BASE_HEARTS = 3

export interface GameProgress {
  /** höchstes spielbares Level (1 … LEVEL_COUNT) */
  unlocked: number
  /** Sterne je Level, stars[0] gehört zu Level 1 (0 = noch nicht geschafft) */
  stars: number[]
  /** Fehlversuche hintereinander im Level `failLevel` – steuert die Hilfsherzen */
  fails: number
  failLevel: number
}

export function newProgress(): GameProgress {
  return { unlocked: 1, stars: Array(LEVEL_COUNT).fill(0), fails: 0, failLevel: 0 }
}

/** Ins Ziel = immer mindestens 1 Stern. Ohne Treffer 3, mit einem Treffer 2. */
export function starsForHits(hits: number, fromFlag = false): number {
  // Ab der Fahne gestartet heißt: vorher schon erwischt – 3 Sterne gibt es nur am Stück
  return hits === 0 && !fromFlag ? 3 : hits <= 1 ? 2 : 1
}

export interface WinResult {
  progress: GameProgress
  firstClear: boolean
  unlockedNew: boolean
}

export function recordWin(p: GameProgress, level: number, stars: number): WinResult {
  const before = p.stars[level - 1] ?? 0
  const list = [...p.stars]
  list[level - 1] = Math.max(before, stars)
  const unlocked = Math.min(LEVEL_COUNT, Math.max(p.unlocked, level + 1))
  return {
    progress: { unlocked, stars: list, fails: 0, failLevel: 0 },
    firstClear: before === 0,
    unlockedNew: unlocked > p.unlocked,
  }
}

export function recordFail(p: GameProgress, level: number): GameProgress {
  return { ...p, fails: p.failLevel === level ? p.fails + 1 : 1, failLevel: level }
}

/** Niemand soll an einem Level hängen bleiben: nach 2 Fehlversuchen +1 Herz, nach 4 +2. */
export function bonusHearts(p: GameProgress, level: number): number {
  if (p.failLevel !== level) return 0
  return p.fails >= 4 ? 2 : p.fails >= 2 ? 1 : 0
}

export function totalStars(p: GameProgress): number {
  return p.stars.reduce((a, b) => a + b, 0)
}

/** Wo es weitergeht: das erste offene Level ohne Stern, sonst das mit den wenigsten Sternen. */
export function nextLevel(p: GameProgress): number {
  const open = p.stars.slice(0, p.unlocked)
  const fresh = open.indexOf(0)
  return (fresh >= 0 ? fresh : open.indexOf(Math.min(...open))) + 1
}
