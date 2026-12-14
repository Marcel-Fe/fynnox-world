import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { bonusHearts, recordFail, recordWin, type GameId } from '../games/levels.ts'
import type { Outcome } from '../board/outcomes.ts'
import {
  applyReward,
  claimDaily,
  completeRegion,
  initialState,
  normalizeSave,
  refreshEnergy,
  spendEnergy,
  startNewJourney,
} from './logic.ts'
import type { PlayerState, RegionId, Reward, Settings } from './types.ts'

interface Actions {
  reward: (r: Reward) => number
  tickEnergy: () => void
  spendRoll: () => boolean
  /** Neues Feld samt offener Wirkung in einem Schritt sichern */
  land: (position: number, pending: Outcome | null) => void
  setFreeRoll: (on: boolean) => void
  newJourney: () => void
  finishRegion: (id: RegionId) => void
  claimDaily: () => { reward: Reward; day: number } | null
  /** Sieg speichern; sagt, ob es das erste Mal war und ob ein Level aufging */
  winLevel: (game: GameId, level: number, stars: number, meters: number) => { firstClear: boolean; unlockedNew: boolean }
  failLevel: (game: GameId, level: number, meters: number) => void
  helpHearts: (game: GameId, level: number) => number
  /** Beute der laufenden Partie vormerken, falls das Handy die App beendet (null = erledigt) */
  setRunLoot: (r: Reward | null) => void
  setSetting: <K extends keyof Settings>(k: K, v: Settings[K]) => void
}

function countRun(stats: PlayerState['stats'], game: GameId, meters: number): PlayerState['stats'] {
  return game === 'temple'
    ? { ...stats, templeBest: Math.max(stats.templeBest, meters), templeRuns: stats.templeRuns + 1 }
    : { ...stats, hoverBest: Math.max(stats.hoverBest, meters), hoverRuns: stats.hoverRuns + 1 }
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
      land: (boardPosition, pending) => set({ boardPosition, pending }),
      setFreeRoll: (freeRoll) => set({ freeRoll }),
      newJourney: () => set(startNewJourney(get())),
      finishRegion: (id) => set(completeRegion(get(), id)),
      claimDaily: () => {
        const res = claimDaily(get(), Date.now())
        if (!res) return null
        set(res.state)
        return { reward: res.reward, day: res.day }
      },
      winLevel: (game, level, stars, meters) => {
        const s = get()
        const res = recordWin(s.games[game], level, stars)
        set({ games: { ...s.games, [game]: res.progress }, stats: countRun(s.stats, game, meters) })
        return { firstClear: res.firstClear, unlockedNew: res.unlockedNew }
      },
      failLevel: (game, level, meters) =>
        set((s) => ({
          games: { ...s.games, [game]: recordFail(s.games[game], level) },
          stats: countRun(s.stats, game, meters),
        })),
      setRunLoot: (runLoot) => set({ runLoot }),
      helpHearts: (game, level) => bonusHearts(get().games[game], level),
      setSetting: (k, v) => set((s) => ({ settings: { ...s.settings, [k]: v } })),
    }),
    {
      name: SAVE_KEY,
      version: 2,
      // Ältere Stände nicht verwerfen: normalizeSave ergänzt alles Fehlende
      migrate: (old) => old as PlayerState,
      merge: (saved, current) => (saved ? { ...current, ...normalizeSave(saved as Partial<PlayerState>, Date.now()) } : current),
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
