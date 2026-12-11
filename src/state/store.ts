import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  applyReward,
  claimDaily,
  completeRegion,
  initialState,
  refreshEnergy,
  spendEnergy,
} from './logic.ts'
import type { PlayerState, RegionId, Reward, Settings } from './types.ts'

interface Actions {
  reward: (r: Reward) => number
  tickEnergy: () => void
  spendRoll: () => boolean
  setPosition: (i: number) => void
  finishRegion: (id: RegionId) => void
  claimDaily: () => { reward: Reward; day: number } | null
  recordTemple: (meters: number) => void
  setSetting: <K extends keyof Settings>(k: K, v: Settings[K]) => void
}

export type Store = PlayerState & Actions

export const SAVE_KEY = 'fynnox-world-save-v1'

export const useGame = create<Store>()(
  persist(
    (set, get) => ({
      ...initialState(Date.now()),
      reward: (r) => {
        const { state, levelUps } = applyReward(get(), r)
        set(state)
        return levelUps
      },
      tickEnergy: () => {
        const s = get()
        const next = refreshEnergy(s, Date.now())
        if (next !== s) set(next)
      },
      spendRoll: () => {
        const next = spendEnergy(get(), Date.now())
        if (!next) return false
        set(next)
        return true
      },
      setPosition: (i) => set({ boardPosition: i }),
      finishRegion: (id) => set(completeRegion(get(), id)),
      claimDaily: () => {
        const res = claimDaily(get(), Date.now())
        if (!res) return null
        set(res.state)
        return { reward: res.reward, day: res.day }
      },
      recordTemple: (m) =>
        set((s) => ({ stats: { templeBest: Math.max(s.stats.templeBest, m), templeRuns: s.stats.templeRuns + 1 } })),
      setSetting: (k, v) => set((s) => ({ settings: { ...s.settings, [k]: v } })),
    }),
    {
      name: SAVE_KEY,
      version: 1,
      // nur Daten speichern, keine Funktionen
      partialize: (s) => {
        const data: Partial<Store> = { ...s }
        for (const key of Object.keys(data) as (keyof Store)[]) {
          if (typeof data[key] === 'function') delete data[key]
        }
        return data as PlayerState
      },
    },
  ),
)
