import { REGIONS } from '../board/board.ts'
import type { PlayerState, RegionId, RegionProgress, Reward } from './types.ts'

export const ENERGY_MAX = 5
export const ENERGY_REFILL_MS = 3 * 60 * 1000

export function initialState(now: number): PlayerState {
  const regionProgress = Object.fromEntries(
    REGIONS.map((r, i) => [r.id, { unlocked: i === 0, completed: false }]),
  ) as Record<RegionId, RegionProgress>
  return {
    version: 1,
    playerLevel: 1,
    xp: 0,
    coins: 100,
    crystals: 5,
    energy: ENERGY_MAX,
    energyUpdatedAt: now,
    boardPosition: 0,
    regionProgress,
    unlockedCharacters: ['fynnox'],
    outfits: { owned: ['explorer'], equipped: 'explorer' },
    collection: { mapPieces: 0, worldTokens: 0, chestsOpened: 0, badges: [] },
    dailyRewards: { lastClaimDay: '', streak: 0 },
    settings: { sound: true, haptics: true },
    stats: { templeBest: 0, templeRuns: 0 },
  }
}

/** XP, die man in Level n braucht, um Level n+1 zu erreichen. */
export function xpForLevel(level: number): number {
  return 80 + level * 40
}

export interface ApplyResult {
  state: PlayerState
  levelUps: number
}

export function applyReward(s: PlayerState, r: Reward): ApplyResult {
  let next: PlayerState = {
    ...s,
    coins: Math.max(0, s.coins + (r.coins ?? 0)),
    crystals: Math.max(0, s.crystals + (r.crystals ?? 0)),
    energy: Math.min(ENERGY_MAX, Math.max(0, s.energy + (r.energy ?? 0))),
    collection: {
      ...s.collection,
      mapPieces: s.collection.mapPieces + (r.mapPieces ?? 0),
      worldTokens: s.collection.worldTokens + (r.worldTokens ?? 0),
      chestsOpened: s.collection.chestsOpened + (r.chests ?? 0),
    },
  }
  let levelUps = 0
  let xp = s.xp + (r.xp ?? 0)
  let level = s.playerLevel
  while (xp >= xpForLevel(level)) {
    xp -= xpForLevel(level)
    level += 1
    levelUps += 1
  }
  next = { ...next, xp, playerLevel: level }
  if (levelUps > 0) {
    // Level-Aufstieg: Energie voll + kleines Kristall-Geschenk
    next = { ...next, energy: ENERGY_MAX, crystals: next.crystals + 10 * levelUps }
  }
  return { state: next, levelUps }
}

/** Energie läuft mit der Zeit nach (1 pro ENERGY_REFILL_MS, bis ENERGY_MAX). */
export function refreshEnergy(s: PlayerState, now: number): PlayerState {
  if (s.energy >= ENERGY_MAX) {
    return s.energyUpdatedAt === now ? s : { ...s, energyUpdatedAt: now }
  }
  const gained = Math.floor((now - s.energyUpdatedAt) / ENERGY_REFILL_MS)
  if (gained <= 0) return s
  const energy = Math.min(ENERGY_MAX, s.energy + gained)
  const energyUpdatedAt = energy >= ENERGY_MAX ? now : s.energyUpdatedAt + gained * ENERGY_REFILL_MS
  return { ...s, energy, energyUpdatedAt }
}

export function msUntilNextEnergy(s: PlayerState, now: number): number {
  if (s.energy >= ENERGY_MAX) return 0
  return Math.max(0, s.energyUpdatedAt + ENERGY_REFILL_MS - now)
}

export function spendEnergy(s: PlayerState, now: number): PlayerState | null {
  const fresh = refreshEnergy(s, now)
  if (fresh.energy <= 0) return null
  // Lief die Energie bisher nicht nach (war voll), startet die Uhr jetzt.
  const energyUpdatedAt = fresh.energy >= ENERGY_MAX ? now : fresh.energyUpdatedAt
  return { ...fresh, energy: fresh.energy - 1, energyUpdatedAt }
}

export function completeRegion(s: PlayerState, id: RegionId): PlayerState {
  const idx = REGIONS.findIndex((r) => r.id === id)
  const nextRegion = REGIONS[idx + 1]
  const regionProgress = { ...s.regionProgress, [id]: { unlocked: true, completed: true } }
  if (nextRegion) regionProgress[nextRegion.id] = { ...regionProgress[nextRegion.id], unlocked: true }
  const badges = s.collection.badges.includes(id) ? s.collection.badges : [...s.collection.badges, id]
  return { ...s, regionProgress, collection: { ...s.collection, badges } }
}

/** 7-Tage-Kreis der täglichen Belohnung. */
export const DAILY_REWARDS: Reward[] = [
  { coins: 50 },
  { crystals: 3 },
  { coins: 80 },
  { coins: 100, chests: 1 },
  { crystals: 5 },
  { coins: 120 },
  { crystals: 10, mapPieces: 1 },
]

export function dayKey(now: number): string {
  const d = new Date(now)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export function canClaimDaily(s: PlayerState, now: number): boolean {
  return s.dailyRewards.lastClaimDay !== dayKey(now)
}

/**
 * Nächster Tag im Kreis. Bewusst ohne Zurücksetzen nach einer Pause:
 * kein Druck, jeden Tag spielen zu müssen.
 */
export function nextDailyIndex(s: PlayerState): number {
  return s.dailyRewards.streak % DAILY_REWARDS.length
}

export function claimDaily(s: PlayerState, now: number): { state: PlayerState; reward: Reward; day: number } | null {
  if (!canClaimDaily(s, now)) return null
  const idx = nextDailyIndex(s)
  const reward = DAILY_REWARDS[idx]
  const applied = applyReward(s, reward).state
  return {
    state: { ...applied, dailyRewards: { lastClaimDay: dayKey(now), streak: idx + 1 } },
    reward,
    day: idx + 1,
  }
}
