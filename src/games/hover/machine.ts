/**
 * Hoverboard-Zustände (laut Masterprompt):
 * hover_idle → left/right/boost/jump → landing → hover_idle, dazu hit und celebrate
 */
export type HoverState = 'hover_idle' | 'left' | 'right' | 'boost' | 'jump' | 'landing' | 'hit' | 'celebrate'

export interface HoverInput {
  onGround: boolean
  /** −1 = fährt gerade nach links, +1 = nach rechts, 0 = in der Spur */
  steer: number
  boosting: boolean
  hit: boolean
  finished: boolean
}

export interface HoverMachine {
  state: HoverState
  time: number
}

const HOLD: Partial<Record<HoverState, number>> = { landing: 0.14, hit: 0.35 }

export function createHoverMachine(): HoverMachine {
  return { state: 'hover_idle', time: 0 }
}

function riding(i: HoverInput): HoverState {
  if (i.steer < 0) return 'left'
  if (i.steer > 0) return 'right'
  return i.boosting ? 'boost' : 'hover_idle'
}

export function stepHoverMachine(m: HoverMachine, i: HoverInput, dt: number): HoverMachine {
  const time = m.time + dt
  const held = time < (HOLD[m.state] ?? 0)
  let state: HoverState
  if (i.finished || m.state === 'celebrate') state = 'celebrate'
  else if (i.hit) state = 'hit'
  else if (m.state === 'hit' && held) state = 'hit'
  else if (!i.onGround) state = 'jump'
  else if (m.state === 'jump') state = 'landing'
  else if (m.state === 'landing' && held) state = 'landing'
  else state = riding(i)
  return state === m.state ? { state, time } : { state, time: 0 }
}
