/**
 * Character-State-Machine (laut Masterprompt):
 * idle → run → jump_start → jump_rise → jump_peak → fall → land → run
 * run → slide_start → slide_loop → slide_end → run
 * dazu: hit (Stolpern) und celebrate (Ziel erreicht)
 */
export type CharState =
  | 'idle'
  | 'run'
  | 'jump_start'
  | 'jump_rise'
  | 'jump_peak'
  | 'fall'
  | 'land'
  | 'slide_start'
  | 'slide_loop'
  | 'slide_end'
  | 'hit'
  | 'celebrate'

export interface CharInput {
  onGround: boolean
  /** vertikale Geschwindigkeit, negativ = nach oben */
  vy: number
  /** wird gerade gerutscht (Rutschzeit läuft noch)? */
  sliding: boolean
  running: boolean
  hit: boolean
  finished: boolean
}

export interface CharMachine {
  state: CharState
  time: number
}

/** Mindestdauer kurzer Übergangszustände in Sekunden */
const HOLD: Partial<Record<CharState, number>> = {
  jump_start: 0.08,
  land: 0.12,
  slide_start: 0.1,
  slide_end: 0.14,
  hit: 0.35,
}

const PEAK_BAND = 220 // |vy| darunter gilt als Scheitelpunkt

export function createMachine(): CharMachine {
  return { state: 'idle', time: 0 }
}

function next(m: CharMachine, i: CharInput): CharState {
  const s = m.state
  const held = m.time < (HOLD[s] ?? 0)
  if (i.finished) return 'celebrate'
  if (s === 'celebrate') return 'celebrate'
  if (i.hit && s !== 'hit') return 'hit'
  if (s === 'hit') return held ? 'hit' : i.onGround ? 'run' : 'fall'
  if (!i.running) return 'idle'

  switch (s) {
    case 'idle':
      return 'run'
    case 'run':
      if (!i.onGround) return i.vy < 0 ? 'jump_start' : 'fall'
      if (i.sliding) return 'slide_start'
      return 'run'
    case 'jump_start':
      if (held) return 'jump_start'
      return i.vy < -PEAK_BAND ? 'jump_rise' : 'jump_peak'
    case 'jump_rise':
      if (i.onGround) return 'land'
      return i.vy < -PEAK_BAND ? 'jump_rise' : 'jump_peak'
    case 'jump_peak':
      if (i.onGround) return 'land'
      return i.vy > PEAK_BAND ? 'fall' : 'jump_peak'
    case 'fall':
      return i.onGround ? 'land' : 'fall'
    case 'land':
      if (!i.onGround) return i.vy < 0 ? 'jump_start' : 'fall'
      if (held) return 'land'
      return i.sliding ? 'slide_start' : 'run'
    case 'slide_start':
      if (!i.onGround) return 'fall'
      if (held) return 'slide_start'
      return i.sliding ? 'slide_loop' : 'slide_end'
    case 'slide_loop':
      if (!i.onGround) return 'fall'
      return i.sliding ? 'slide_loop' : 'slide_end'
    case 'slide_end':
      if (!i.onGround) return i.vy < 0 ? 'jump_start' : 'fall'
      return held ? 'slide_end' : 'run'
  }
}

export function stepMachine(m: CharMachine, i: CharInput, dt: number): CharMachine {
  const t = m.time + dt
  const state = next({ state: m.state, time: t }, i)
  return state === m.state ? { state, time: t } : { state, time: 0 }
}

/** Welche Animationsbilder (Dateinamen unter art/fynnox) zu welchem Zustand gehören. */
export const STATE_FRAMES: Record<CharState, { frames: string[]; fps: number; loop: boolean }> = {
  idle: { frames: ['idle_side'], fps: 1, loop: true },
  run: { frames: ['run_1', 'run_2', 'run_3', 'run_4', 'run_5', 'run_6', 'run_7', 'run_8'], fps: 15, loop: true },
  jump_start: { frames: ['jump_takeoff'], fps: 1, loop: false },
  jump_rise: { frames: ['jump_rise'], fps: 1, loop: false },
  jump_peak: { frames: ['jump_peak'], fps: 1, loop: false },
  fall: { frames: ['jump_fall'], fps: 1, loop: false },
  land: { frames: ['jump_land'], fps: 1, loop: false },
  slide_start: { frames: ['slide_start'], fps: 1, loop: false },
  slide_loop: { frames: ['slide_loop_1', 'slide_loop_2', 'slide_loop_3'], fps: 10, loop: true },
  slide_end: { frames: ['slide_end'], fps: 1, loop: false },
  hit: { frames: ['jump_crouch'], fps: 1, loop: false },
  celebrate: { frames: ['jump_happy'], fps: 1, loop: false },
}

export function frameFor(m: CharMachine): string {
  const def = STATE_FRAMES[m.state]
  const n = Math.floor(m.time * def.fps)
  const i = def.loop ? n % def.frames.length : Math.min(n, def.frames.length - 1)
  return def.frames[i]
}
