import { useGame } from '../state/store.ts'

/** Kleine, selbst erzeugte Spieltöne (Web Audio) – keine fremden Audiodateien nötig. */
let ctx: AudioContext | null = null

function audio(): AudioContext | null {
  if (!useGame.getState().settings.sound) return null
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    ctx = new AC()
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.15, slideTo?: number, delay = 0) {
  const a = audio()
  if (!a) return
  const t = a.currentTime + delay
  const o = a.createOscillator()
  const g = a.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(a.destination)
  o.start(t)
  o.stop(t + dur + 0.02)
}

function noise(dur: number, vol = 0.12, freq = 900) {
  const a = audio()
  if (!a) return
  const len = Math.floor(a.sampleRate * dur)
  const buf = a.createBuffer(1, len, a.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len)
  const src = a.createBufferSource()
  src.buffer = buf
  const f = a.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.value = freq
  const g = a.createGain()
  g.gain.value = vol
  src.connect(f).connect(g).connect(a.destination)
  src.start()
}

export const sfx = {
  tap: () => tone(660, 0.06, 'triangle', 0.08),
  coin: () => {
    tone(988, 0.07, 'square', 0.05)
    tone(1319, 0.12, 'square', 0.05, undefined, 0.06)
  },
  crystal: () => {
    tone(1568, 0.18, 'sine', 0.1)
    tone(2093, 0.25, 'sine', 0.07, undefined, 0.08)
  },
  jump: () => tone(320, 0.18, 'triangle', 0.12, 720),
  steer: () => noise(0.12, 0.07, 2200),
  boost: () => {
    tone(220, 0.5, 'sawtooth', 0.07, 1400)
    noise(0.5, 0.1, 1800)
  },
  oxygen: () => [420, 560, 700, 900].forEach((f, i) => tone(f, 0.12, 'sine', 0.11, f * 1.5, i * 0.06)),
  /** einmal kurz, wenn die Luft knapp wird – kein Daueralarm */
  lowair: () => {
    tone(520, 0.14, 'triangle', 0.09)
    tone(415, 0.2, 'triangle', 0.09, undefined, 0.16)
  },
  current: () => noise(0.6, 0.09, 700),
  smash: () => noise(0.18, 0.2, 500),
  slide: () => noise(0.25, 0.15, 1400),
  land: () => noise(0.08, 0.1, 300),
  hit: () => {
    tone(140, 0.25, 'sawtooth', 0.12, 60)
    noise(0.2, 0.18, 200)
  },
  chest: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.1, undefined, i * 0.07)),
  dice: () => {
    for (let i = 0; i < 6; i++) setTimeout(() => noise(0.04, 0.12, 2400), i * 90)
  },
  step: () => tone(440, 0.07, 'triangle', 0.06, 520),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.11, undefined, i * 0.1)),
  fail: () => [392, 330, 262].forEach((f, i) => tone(f, 0.22, 'triangle', 0.1, undefined, i * 0.12)),
  rumble: () => noise(0.5, 0.12, 120),
}

export function vibrate(ms: number | number[]) {
  if (!useGame.getState().settings.haptics) return
  navigator.vibrate?.(ms)
}
