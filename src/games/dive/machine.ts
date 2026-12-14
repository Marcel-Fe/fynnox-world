/** Tauch-Zustände (laut Masterprompt): swim → pickup / hit / oxygen_gain / goal */
export type DiveState = 'swim' | 'pickup' | 'hit' | 'oxygen_gain' | 'goal'

export interface DiveInput {
  pickup: boolean
  oxygen: boolean
  hit: boolean
  finished: boolean
}

export interface DiveMachine {
  state: DiveState
  time: number
}

const HOLD: Record<DiveState, number> = { swim: 0, pickup: 0.25, oxygen_gain: 0.55, hit: 0.5, goal: 0 }

export function createDiveMachine(): DiveMachine {
  return { state: 'swim', time: 0 }
}

export function stepDiveMachine(m: DiveMachine, i: DiveInput, dt: number): DiveMachine {
  const time = m.time + dt
  const held = time < HOLD[m.state]
  if (i.finished || m.state === 'goal') return m.state === 'goal' ? { state: 'goal', time } : { state: 'goal', time: 0 }
  // Treffer geht vor Luft holen, Luft holen vor Münzen
  if (i.hit) return { state: 'hit', time: 0 }
  if (m.state === 'hit' && held) return { state: 'hit', time }
  if (i.oxygen) return { state: 'oxygen_gain', time: 0 }
  if (m.state === 'oxygen_gain' && held) return { state: 'oxygen_gain', time }
  if (i.pickup) return { state: 'pickup', time: 0 }
  if (m.state === 'pickup' && held) return { state: 'pickup', time }
  return m.state === 'swim' ? { state: 'swim', time } : { state: 'swim', time: 0 }
}
