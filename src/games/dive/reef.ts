/**
 * Gemalte Teile des Riffs: Felsen, Korallen, Ruinen. Alles wird einmal auf eine
 * eigene Fläche gezeichnet und danach nur noch verschoben – das schont schwache Handys.
 * Maße in „u“ = Pixel pro Meter.
 */
import { drawPaw, hexA, mix, round } from '../draw.ts'
import { mulberry32 } from '../rng.ts'
import type { DiveLevel } from './levels.ts'

type G = CanvasRenderingContext2D
type Rng = () => number

export interface Theme {
  /** Wasser oben → unten im Bild, am Anfang und am Ende des Levels */
  water: [string, string]
  waterDeep: [string, string]
  /** Felsen: hell, mittel, dunkel */
  stone: [string, string, string]
  moss: string
  ruin: string
  /** 0 = heller Tag, 1 = dunkle Tiefe, in der nur Fynnox und das Riff leuchten */
  dark: number
}

export const THEMES: Record<DiveLevel['mood'], Theme> = {
  lagoon: { water: ['#7fecf5', '#1c9fdc'], waterDeep: ['#2fb3e8', '#0f74c0'], stone: ['#b9bfcf', '#7d869f', '#3c4663'], moss: '#4fbf6a', ruin: '#1c7fb8', dark: 0 },
  reef: { water: ['#58d3ee', '#1583cc'], waterDeep: ['#1f93d6', '#0b559f'], stone: ['#a9b2c9', '#6b7796', '#313c5c'], moss: '#3fae74', ruin: '#14669f', dark: 0.12 },
  deep: { water: ['#36a8e4', '#0e5db0'], waterDeep: ['#1a6cc0', '#0a3582'], stone: ['#97a4c8', '#5a6891', '#283256'], moss: '#37a08a', ruin: '#0f4a8c', dark: 0.3 },
  night: { water: ['#3a7bd8', '#1c2f86'], waterDeep: ['#3346a8', '#120f4a'], stone: ['#8f92cf', '#525596', '#23244f'], moss: '#3fb9a6', ruin: '#1b2a78', dark: 0.5 },
}

const CORALS = ['#ff5fa8', '#ff8a3d', '#b565ff', '#ffc531', '#ff5d5d', '#37d0c8']

export function layer(w: number, h: number, scale: number): [HTMLCanvasElement, G] {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.ceil(w * scale))
  c.height = Math.max(1, Math.ceil(h * scale))
  const g = c.getContext('2d')!
  g.scale(scale, scale)
  return [c, g]
}

// ---------- Steine ----------

/** Unregelmäßiger, leicht eckiger Stein */
function stonePath(g: G, x: number, y: number, rx: number, ry: number, rng: Rng) {
  const n = 8
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + rng() * 0.35
    const r = 0.86 + rng() * 0.22
    return [x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r]
  })
  g.beginPath()
  for (let i = 0; i < n; i++) {
    const [ax, ay] = pts[i]
    const [bx, by] = pts[(i + 1) % n]
    // Ecken nur leicht runden: so wirkt es wie Fels, nicht wie Kartoffeln
    const p = [ax + (bx - ax) * 0.22, ay + (by - ay) * 0.22]
    const q = [ax + (bx - ax) * 0.78, ay + (by - ay) * 0.78]
    if (i === 0) g.moveTo(p[0], p[1])
    else g.quadraticCurveTo(ax, ay, p[0], p[1])
    g.lineTo(q[0], q[1])
    if (i === n - 1) {
      const [cx, cy] = pts[0]
      const [dx, dy] = pts[1]
      g.quadraticCurveTo(cx, cy, cx + (dx - cx) * 0.22, cy + (dy - cy) * 0.22)
    }
  }
  g.closePath()
}

function paintStone(g: G, x: number, y: number, rx: number, ry: number, u: number, t: Theme, rng: Rng) {
  const [light, mid, dark] = t.stone
  stonePath(g, x, y, rx, ry, rng)
  const body = g.createLinearGradient(x - rx * 0.3, y - ry, x + rx * 0.3, y + ry)
  const tone = rng() * 0.25
  const warm = rng() < 0.4 ? '#a98f7a' : '#8fb3c9'
  body.addColorStop(0, mix(mix(light, warm, 0.25), '#ffffff', 0.1))
  body.addColorStop(0.3, mix(mix(light, mid, 0.5 + tone), warm, 0.12))
  body.addColorStop(0.62, mix(mid, dark, 0.35 + tone))
  body.addColorStop(1, mix(dark, '#0a1030', 0.35))
  g.fillStyle = body
  g.fill()
  g.lineWidth = u * 0.05
  g.strokeStyle = mix(dark, '#0a1030', 0.5)
  g.stroke()
  g.save()
  g.clip()
  // Lichtkante oben links, Riss und Sprenkel
  g.strokeStyle = hexA('#ffffff', 0.35)
  g.lineWidth = u * 0.07
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(x - rx * 0.62, y - ry * 0.45)
  g.quadraticCurveTo(x - rx * 0.2, y - ry * 0.86, x + rx * 0.35, y - ry * 0.72)
  g.stroke()
  g.strokeStyle = hexA(mix(dark, '#0a1030', 0.4), 0.6)
  g.lineWidth = u * 0.035
  g.beginPath()
  const cx = x + (rng() - 0.5) * rx
  g.moveTo(cx, y - ry * 0.3)
  g.lineTo(cx + rx * 0.14, y + ry * 0.1)
  g.lineTo(cx - rx * 0.04, y + ry * 0.5)
  g.stroke()
  g.fillStyle = hexA(dark, 0.4)
  for (let i = 0; i < 4; i++) {
    g.beginPath()
    g.arc(x + (rng() - 0.5) * rx * 1.5, y + (rng() - 0.3) * ry * 1.2, u * (0.02 + rng() * 0.03), 0, Math.PI * 2)
    g.fill()
  }
  g.restore()
}

function paintMoss(g: G, x: number, y: number, w: number, u: number, t: Theme, rng: Rng) {
  for (let i = 0; i < w / (u * 0.13); i++) {
    const px = x + i * u * 0.13
    const r = u * (0.09 + rng() * 0.09)
    g.fillStyle = mix(t.moss, i % 2 ? '#0d4f4a' : '#c9ff9a', 0.15 + rng() * 0.2)
    g.beginPath()
    g.arc(px, y + (rng() - 0.5) * u * 0.1, r, 0, Math.PI * 2)
    g.fill()
  }
}

/** Algen, die unter einem Vorsprung herabhängen */
function hangingWeed(g: G, x0: number, x1: number, y: number, u: number, t: Theme, rng: Rng) {
  for (let x = x0; x < x1; x += u * 0.32) {
    const len = u * (0.35 + rng() * 0.7)
    g.fillStyle = mix(t.moss, '#083a44', 0.25 + rng() * 0.35)
    g.beginPath()
    g.moveTo(x - u * 0.09, y - u * 0.5)
    g.quadraticCurveTo(x - u * 0.16, y - u * 0.5 + len * 0.6, x + u * (rng() - 0.5) * 0.2, y - u * 0.5 + len)
    g.quadraticCurveTo(x + u * 0.14, y - u * 0.5 + len * 0.5, x + u * 0.09, y - u * 0.5)
    g.fill()
  }
}

// ---------- Korallen ----------

type Seg = [number, number, number, number, number]

function strokeAll(g: G, segs: Seg[], color: string, u: number) {
  g.lineCap = 'round'
  const [bx, by] = segs[0]
  const reach = Math.max(1, ...segs.map(([, , x, y]) => Math.hypot(x - bx, y - by)))
  const body = g.createRadialGradient(bx, by, 0, bx, by, reach)
  body.addColorStop(0, mix(color, '#3b0f52', 0.5))
  body.addColorStop(0.45, color)
  body.addColorStop(1, mix(color, '#fff3d6', 0.45))
  const passes: [string | CanvasGradient, number, number, number][] = [
    [mix(color, '#2a0b3d', 0.65), 1, u * 0.055, 0],
    [body, 1, 0, 0],
    [hexA('#ffffff', 0.4), 0.22, 0, -0.24],
  ]
  for (const [c, k, extra, shift] of passes) {
    g.strokeStyle = c
    for (const [x0, y0, x1, y1, w] of segs) {
      g.lineWidth = w * k + extra
      g.beginPath()
      g.moveTo(x0 + w * shift, y0)
      g.lineTo(x1 + w * shift, y1)
      g.stroke()
    }
  }
}

function branchCoral(g: G, x: number, y: number, size: number, angle: number, color: string, u: number, rng: Rng) {
  const segs: Seg[] = []
  const grow = (px: number, py: number, a: number, len: number, w: number, depth: number) => {
    const qx = px + Math.cos(a) * len
    const qy = py + Math.sin(a) * len
    segs.push([px, py, qx, qy, w])
    if (depth === 0) return
    const n = depth > 1 ? 3 : 2
    for (let i = 0; i < n; i++) grow(qx, qy, a + (i - (n - 1) / 2) * 0.75 + (rng() - 0.5) * 0.3, len * (0.62 + rng() * 0.16), w * 0.78, depth - 1)
  }
  grow(x, y, angle, size * 0.4, size * 0.2, 2)
  strokeAll(g, segs, color, u)
  g.fillStyle = mix(color, '#ffffff', 0.7)
  for (const [x0, y0, x1, y1, w] of segs) {
    for (const t of [0.35, 0.75]) {
      g.beginPath()
      g.arc(x0 + (x1 - x0) * t + w * (rng() - 0.3) * 0.5, y0 + (y1 - y0) * t, w * 0.11, 0, Math.PI * 2)
      g.fill()
    }
  }
}

function tubeCoral(g: G, x: number, y: number, size: number, angle: number, color: string, u: number, rng: Rng) {
  for (let i = 0; i < 5; i++) {
    const a = angle + (i - 2) * 0.24
    const len = size * (0.5 + rng() * 0.4)
    const bx = x + (i - 2) * size * 0.1
    const tx = bx + Math.cos(a) * len
    const ty = y + Math.sin(a) * len
    strokeAll(g, [[bx, y, tx, ty, size * 0.2]], mix(color, '#3b0f52', i % 2 ? 0.2 : 0), u)
    g.fillStyle = mix(color, '#2a0b3d', 0.7)
    g.beginPath()
    g.ellipse(tx, ty, size * 0.065, size * 0.05, a, 0, Math.PI * 2)
    g.fill()
  }
}

function anemone(g: G, x: number, y: number, size: number, angle: number, color: string, u: number, rng: Rng) {
  const segs: Seg[] = []
  for (let i = 0; i < 9; i++) {
    const a = angle + (i - 4) * 0.28
    const len = size * (0.42 + rng() * 0.16)
    segs.push([x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, size * 0.1])
  }
  strokeAll(g, segs, color, u)
  g.fillStyle = mix(color, '#ffffff', 0.6)
  for (const [, , tx, ty, w] of segs) {
    g.beginPath()
    g.arc(tx, ty, w * 0.55, 0, Math.PI * 2)
    g.fill()
  }
}

export function coral(g: G, x: number, y: number, size: number, angle: number, u: number, rng: Rng) {
  const color = CORALS[Math.floor(rng() * CORALS.length)]
  const draw = [branchCoral, branchCoral, tubeCoral, anemone][Math.floor(rng() * 4)]
  draw(g, x, y, size, angle, color, u, rng)
}

/** Rote Stachelkoralle: überall, wo sie wächst, tut es weh */
function thornCoral(g: G, x0: number, x1: number, y: number, u: number, rng: Rng) {
  const n = Math.max(3, Math.round((x1 - x0) / (u * 0.42)))
  const spike = (x: number, yy: number, a: number, len: number) => {
    const w = u * 0.16
    const tip = [x + Math.cos(a) * len, yy + Math.sin(a) * len]
    const grad = g.createLinearGradient(x, yy, tip[0], tip[1])
    grad.addColorStop(0, '#e2322c')
    grad.addColorStop(1, '#ffc1a6')
    g.fillStyle = grad
    g.strokeStyle = '#7c0f1c'
    g.lineWidth = u * 0.035
    g.beginPath()
    g.moveTo(x - Math.sin(a) * w, yy + Math.cos(a) * w)
    g.lineTo(tip[0], tip[1])
    g.lineTo(x + Math.sin(a) * w, yy - Math.cos(a) * w)
    g.fill()
    g.stroke()
  }
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n
    spike(x, y, -Math.PI / 2 + (rng() - 0.5) * 0.7, u * (0.5 + rng() * 0.12))
  }
  spike(x1, y, -0.3, u * 0.5)
  spike(x1, y + u * 0.1, 0.4, u * 0.46)
  g.lineCap = 'round'
  const body: [string, number, number][] = [['#7c0f1c', 0.56, 0], ['#c81f26', 0.48, 0], ['#ee4636', 0.34, -0.05], ['#ff9a7c', 0.1, -0.14]]
  for (const [c, w, up] of body) {
    g.strokeStyle = c
    g.lineWidth = u * w
    g.beginPath()
    g.moveTo(x0, y + up * u)
    for (let i = 1; i <= n; i++) g.lineTo(x0 + ((x1 - x0) * i) / n, y + up * u + Math.sin(i * 1.7) * u * 0.04)
    g.stroke()
  }
  for (let i = 0; i < n; i++) spike(x0 + ((x1 - x0) * (i + 0.5)) / n, y + u * 0.03, Math.PI / 2 + (rng() - 0.5) * 1.1, u * 0.36)
  for (let i = 0; i < n; i++) spike(x0 + ((x1 - x0) * (i + 0.3)) / n, y - u * 0.02, -Math.PI / 2 + (rng() - 0.5) * 1.6, u * 0.2)
}

// ---------- Fertige Teile ----------

export interface Painted {
  img: HTMLCanvasElement
  /** Größe und Lage in Bildpunkten */
  w: number
  h: number
  /** Abstand der oberen linken Ecke zum Bezugspunkt */
  ox: number
  oy: number
}

/** Felsvorsprung, Wand links, Spitze nach rechts. Bezugspunkt: Spitze auf halber Höhe der Trefferfläche. */
export function paintLedge(len: number, u: number, scale: number, t: Theme, seed: number): Painted {
  const rng = mulberry32(seed * 131 + 7)
  const L = len * u
  const top = u * 2
  const w = L + u * 0.7
  const h = u * 4
  const [img, g] = layer(w, h, scale)
  const y = top
  // unten dicker zur Wand hin, oben eine ebene Reihe
  const cols = Math.max(1, Math.round(len / 1.35))
  for (let row = 2; row >= 0; row--) {
    const share = row === 0 ? 1 : row === 1 ? 0.78 : 0.46
    const n = Math.max(1, Math.round(cols * share))
    for (let i = 0; i < n; i++) {
      const rx = (L * share) / n / 2
      const x = rx * (2 * i + 1) + (row ? (rng() - 0.5) * u * 0.2 : 0)
      const ry = u * (0.5 + rng() * 0.08 + row * 0.06)
      paintStone(g, x, y + u * (0.06 + row * 0.52), rx * 1.15, ry, u, t, rng)
    }
  }
  paintMoss(g, 0, y - u * 0.4, Math.max(u * 0.5, L * 0.62), u, t, rng)
  hangingWeed(g, u * 0.2, L * 0.55, y + u * 1.5, u, t, rng)
  for (let i = 0; i < Math.max(1, Math.round(len / 1.7)); i++) {
    coral(g, u * (0.45 + i * 1.15), y - u * 0.36, u * (0.95 + rng() * 0.45), -Math.PI / 2 + (rng() - 0.5) * 0.4, u, rng)
  }
  thornCoral(g, Math.max(u * 0.35, L - Math.max(u * 1.5, L * 0.5)), L - u * 0.3, y - u * 0.16, u, rng)
  return { img, w, h, ox: -L, oy: -top }
}

/** Riffwand am Rand, oben und unten nahtlos aneinandersetzbar. Für die rechte Seite gespiegelt. */
export function paintWall(height: number, u: number, scale: number, t: Theme, seed: number): Painted {
  const rng = mulberry32(seed * 977 + 3)
  const w = u * 2.6
  const h = height * u
  const [img, g] = layer(w, h, scale)
  const items: { y: number; draw: (y: number, r: Rng) => void }[] = []
  for (let y = 0.3; y < height; y += 1.3) {
    const out = 0.7 + rng() * 0.45
    items.push({
      y: y - 100,
      draw: (yy, r) => {
        g.globalAlpha = 0.9
        paintStone(g, (out - 0.7) * u, yy + 100 * u, u * 0.95, u * 0.85, u, { ...t, stone: [mix(t.stone[1], t.ruin, 0.5), mix(t.stone[2], t.ruin, 0.5), mix(t.stone[2], t.ruin, 0.3)] }, r)
        g.globalAlpha = 1
      },
    })
  }
  for (let y = 0; y < height; y += 0.92) {
    const out = 0.12 + 0.36 * (0.5 + 0.5 * Math.sin((y / height) * Math.PI * 6 + seed)) + rng() * 0.18
    const rx = 0.75 + rng() * 0.3
    items.push({ y, draw: (yy, r) => paintStone(g, (out - rx * 0.55) * u, yy, rx * u, u * (0.62 + rng() * 0.06), u, t, r) })
  }
  // Korallen stehen in Gruppen, dazwischen bleibt Fels
  for (let y = 1.4; y < height - 1; y += 2.6 + rng() * 1.6) {
    for (let k = 0; k < 2 + Math.floor(rng() * 2); k++) {
      const size = (k === 0 ? 1.35 : 0.85) + rng() * 0.35
      const x = 0.1 + k * 0.16
      items.push({ y: y + k * 0.42, draw: (yy, r) => coral(g, u * x, yy, u * size, -1 + k * 0.25 + (r() - 0.5) * 0.4, u, r) })
    }
  }
  items.forEach((item, i) => {
    for (const off of [-height, 0, height]) item.draw((item.y + off) * u, mulberry32(seed * 53 + i))
  })
  return { img, w, h, ox: 0, oy: 0 }
}

/** Ferne Ruinen und Felsnadeln als Schattenriss, oben und unten nahtlos */
export function paintRuins(w: number, h: number, scale: number, t: Theme, seed: number): HTMLCanvasElement {
  const rng = mulberry32(seed * 389 + 1)
  const [img, g] = layer(w, h, scale)
  const front = mix(t.ruin, t.water[1], 0.25)
  const lit = mix(front, '#bff4ff', 0.28)
  const shade = mix(front, '#06183f', 0.35)
  const column = (x: number, y: number, cw: number, ch: number) => {
    const body = g.createLinearGradient(x, 0, x + cw, 0)
    body.addColorStop(0, lit)
    body.addColorStop(0.5, front)
    body.addColorStop(1, shade)
    g.fillStyle = body
    g.fillRect(x, y, cw, ch)
    g.fillStyle = hexA('#06183f', 0.22)
    for (let i = 1; i < 4; i++) g.fillRect(x + (cw * i) / 4, y, cw * 0.05, ch)
    g.fillStyle = front
    round(g, x - cw * 0.22, y - cw * 0.3, cw * 1.44, cw * 0.34, cw * 0.08)
    g.fill()
    g.fillStyle = lit
    g.fillRect(x - cw * 0.18, y - cw * 0.3, cw * 1.36, cw * 0.07)
    g.fillStyle = shade
    round(g, x - cw * 0.16, y + ch - cw * 0.2, cw * 1.32, cw * 0.34, cw * 0.08)
    g.fill()
  }
  const shelf = (side: number, y: number, len: number) => {
    const x0 = side < 0 ? -20 : w + 20
    const dir = -side
    const body = g.createLinearGradient(0, y, 0, y + len * 0.7)
    body.addColorStop(0, lit)
    body.addColorStop(0.25, front)
    body.addColorStop(1, hexA(shade, 0))
    g.fillStyle = body
    g.beginPath()
    g.moveTo(x0, y - 6)
    g.lineTo(x0 + dir * len * 0.7, y - 4)
    g.quadraticCurveTo(x0 + dir * len * 1.05, y + 6, x0 + dir * len * 0.82, y + len * 0.2)
    g.quadraticCurveTo(x0 + dir * len * 0.5, y + len * 0.34, x0 + dir * len * 0.34, y + len * 0.62)
    g.lineTo(x0, y + len * 0.7)
    g.fill()
  }
  const items: { y: number; draw: (y: number) => void }[] = []
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1
    const y = h * ((i + 0.6) / 4)
    const len = w * (0.3 + rng() * 0.12)
    const cw = w * (0.06 + rng() * 0.025)
    const ch = h * (0.1 + rng() * 0.05)
    const two = rng() < 0.6
    const x = side < 0 ? len * 0.12 : w - len * 0.12 - cw
    items.push({
      y,
      draw: (yy) => {
        shelf(side, yy, len)
        column(x, yy - ch, cw, ch)
        if (two) {
          const x2 = x - side * cw * 2.1
          column(x2, yy - ch, cw, ch)
          g.fillStyle = front
          g.fillRect(Math.min(x, x2) - cw * 0.3, yy - ch - cw * 0.75, cw * 3.7, cw * 0.46)
          g.fillStyle = lit
          g.fillRect(Math.min(x, x2) - cw * 0.3, yy - ch - cw * 0.75, cw * 3.7, cw * 0.09)
        }
      },
    })
  }
  for (const item of items) for (const off of [-h, 0, h]) item.draw(item.y + off)
  return img
}

/** Meeresboden mit Schatztor. Bezugspunkt: Mitte der Bodenlinie. */
export function paintGoal(w: number, u: number, scale: number, t: Theme): Painted {
  const rng = mulberry32(4242)
  const ground = u * 6.4
  const h = ground + u * 10
  const [img, g] = layer(w, h, scale)
  const mid = w / 2
  const [light, stone, dark] = t.stone

  // Torbogen aus großen Steinen
  const gold = '#ffcf4a'
  const portal = g.createLinearGradient(0, ground - u * 4.6, 0, ground)
  portal.addColorStop(0, '#d9fbff')
  portal.addColorStop(0.5, '#56d8ff')
  portal.addColorStop(1, '#1c86ff')
  g.fillStyle = portal
  g.beginPath()
  g.moveTo(mid - u * 1.55, ground)
  g.lineTo(mid - u * 1.55, ground - u * 2.9)
  g.arc(mid, ground - u * 2.9, u * 1.55, Math.PI, 0)
  g.lineTo(mid + u * 1.55, ground)
  g.fill()
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) paintBlock(g, mid + side * u * 2.05, ground - u * (0.42 + i * 0.8), u * 1.1, u * 0.82, u, [light, stone, dark])
    round(g, mid + side * u * 2.05 - u * 0.72, ground - u * 3.5, u * 1.44, u * 0.34, u * 0.08)
    g.fillStyle = gold
    g.fill()
    g.strokeStyle = '#8a5a10'
    g.lineWidth = u * 0.05
    g.stroke()
  }
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (i / 8) * Math.PI
    g.save()
    g.translate(mid + Math.cos(a) * u * 2.02, ground - u * 3.2 + Math.sin(a) * u * 2.02)
    g.rotate(a + Math.PI / 2)
    paintBlock(g, 0, 0, u * 0.86, u * 0.9, u, i === 4 ? ['#ffe9a0', gold, '#b87c14'] : [light, stone, dark])
    g.restore()
  }
  drawPaw(g, mid, ground - u * 5.24, u * 0.32, '#8a5a10')

  // Sandboden, darunter Felsen
  const sand = g.createLinearGradient(0, ground - u * 0.3, 0, h)
  sand.addColorStop(0, mix('#ffe6a6', t.water[1], t.dark * 0.5))
  sand.addColorStop(0.12, mix('#e9bd6c', t.water[1], 0.1 + t.dark * 0.5))
  sand.addColorStop(0.5, mix('#8a6a58', t.waterDeep[1], 0.4))
  sand.addColorStop(1, t.waterDeep[1])
  g.fillStyle = sand
  g.beginPath()
  g.moveTo(0, ground - u * 0.35)
  for (let x = 0; x <= w; x += u * 0.5) g.lineTo(x, ground - Math.sin(x / u) * u * 0.12 - (Math.abs(x - mid) / w) * u * 0.8)
  g.lineTo(w, h)
  g.lineTo(0, h)
  g.fill()
  for (let i = 0; i < 26; i++) {
    g.fillStyle = hexA('#7a5426', 0.25)
    g.beginPath()
    g.ellipse(rng() * w, ground + u * (0.3 + rng() * 2), u * (0.1 + rng() * 0.22), u * 0.05, 0, 0, Math.PI * 2)
    g.fill()
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = mid + side * (w * 0.5 - u * i * 0.75)
      paintStone(g, x, ground + u * (0.15 + i * 0.32), u * (0.8 - i * 0.12), u * (0.65 - i * 0.1), u, t, rng)
    }
    for (let i = 0; i < 3; i++) coral(g, mid + side * (w * 0.5 - u * (0.3 + i * 0.75)), ground - u * (0.3 - i * 0.22), u * (1.5 - i * 0.25), -Math.PI / 2 - side * 0.15, u, rng)
  }
  for (let i = 0; i < 7; i++) {
    const x = w * ((i + 0.5) / 7) + (rng() - 0.5) * u
    paintStone(g, x, ground + u * (3 + rng() * 1.2), u * (0.7 + rng() * 0.5), u * (0.5 + rng() * 0.3), u, t, rng)
    coral(g, x + u * 0.5, ground + u * (2.8 + rng()), u * (1 + rng() * 0.4), -Math.PI / 2, u, rng)
  }
  return { img, w, h, ox: -mid, oy: -ground }
}

function paintBlock(g: G, x: number, y: number, w: number, h: number, u: number, [light, mid, dark]: string[]) {
  round(g, x - w / 2, y - h / 2, w, h, u * 0.12)
  const fill = g.createLinearGradient(x - w / 2, y - h / 2, x + w / 2, y + h / 2)
  fill.addColorStop(0, light)
  fill.addColorStop(0.5, mid)
  fill.addColorStop(1, mix(mid, dark, 0.7))
  g.fillStyle = fill
  g.fill()
  g.strokeStyle = mix(dark, '#0a1030', 0.4)
  g.lineWidth = u * 0.05
  g.stroke()
  g.fillStyle = hexA('#ffffff', 0.25)
  round(g, x - w * 0.4, y - h * 0.4, w * 0.7, h * 0.12, u * 0.04)
  g.fill()
}

/** Durchsichtige Blase */
export function paintBubble(size: number): HTMLCanvasElement {
  const [img, g] = layer(size, size, 1)
  const r = size / 2
  const body = g.createRadialGradient(r * 0.75, r * 0.7, r * 0.1, r, r, r * 0.96)
  body.addColorStop(0, 'rgba(255,255,255,0.05)')
  body.addColorStop(0.7, 'rgba(160,230,255,0.14)')
  body.addColorStop(0.9, 'rgba(200,245,255,0.5)')
  body.addColorStop(1, 'rgba(235,252,255,0.85)')
  g.fillStyle = body
  g.beginPath()
  g.arc(r, r, r * 0.95, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = 'rgba(255,255,255,0.9)'
  g.beginPath()
  g.ellipse(r * 0.62, r * 0.5, r * 0.2, r * 0.12, -0.7, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = 'rgba(255,255,255,0.45)'
  g.beginPath()
  g.ellipse(r * 1.4, r * 1.45, r * 0.16, r * 0.07, -0.7, 0, Math.PI * 2)
  g.fill()
  return img
}

/** Weicher Lichtfleck zum Wiederverwenden (spart einen Farbverlauf je Bild und Münze) */
export function paintGlow(color: string): HTMLCanvasElement {
  const [img, g] = layer(128, 128, 1)
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, hexA(color, 0.9))
  grad.addColorStop(0.4, hexA(color, 0.4))
  grad.addColorStop(1, hexA(color, 0))
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  return img
}
