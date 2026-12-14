import type { Reward } from '../state/types.ts'

export interface RunSummary {
  won: boolean
  /** in dieser Partie gefahrene Meter (ab Start oder Fahne) */
  meters: number
  coins: number
  crystals: number
  chests: number
}

/** Was eine Partie bringt. Auch ohne Ziel bleibt alles Gesammelte. */
export function runReward(r: RunSummary): Reward {
  return {
    coins: r.coins + (r.won ? 30 : 0) + Math.floor(r.meters / 100) * 5,
    crystals: r.crystals + (r.won ? 2 : 0),
    // Grund-XP wachsen mit der Strecke: bloßes Neustarten bringt nichts
    xp: Math.min(20, Math.floor(r.meters / 2)) + Math.floor(r.meters / 10) + (r.won ? 30 : 0),
    energy: r.won ? 1 : 0,
    chests: r.chests,
  }
}

/** Einmaliges Geschenk, wenn ein Level zum ersten Mal geschafft ist. */
export function firstClearBonus(level: number): Reward {
  return { coins: 20 + level * 5, crystals: 3 }
}

export function addRewards(a: Reward, b: Reward): Reward {
  const out: Reward = { ...a }
  for (const k of Object.keys(b) as (keyof Reward)[]) out[k] = (out[k] ?? 0) + (b[k] ?? 0)
  return out
}
