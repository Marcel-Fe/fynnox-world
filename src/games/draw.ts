/** Zeichenhilfen für alle Minispiele (Canvas). */
import { image } from '../assets.ts'

export function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const mixCache = new Map<string, string>()
/** t = 0: a, t = 1: b */
export function mix(a: string, b: string, t: number): string {
  const step = Math.round(t * 20)
  const key = a + b + step
  let out = mixCache.get(key)
  if (!out) {
    const [x, y] = [rgb(a), rgb(b)]
    out = '#' + x.map((v, i) => Math.round(v + ((y[i] - v) * step) / 20).toString(16).padStart(2, '0')).join('')
    mixCache.set(key, out)
  }
  return out
}

export function hexA(hex: string, a: number): string {
  return `rgba(${rgb(hex).join(',')},${Math.max(0, a).toFixed(3)})`
}

export function sprite(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, h: number) {
  const img = image(name)
  if (!img.naturalWidth) return
  const w = (img.naturalWidth / img.naturalHeight) * h
  ctx.drawImage(img, x - w / 2, y - h / 2, w, h)
}

export function spriteBottom(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, h: number) {
  const img = image(name)
  if (!img.naturalWidth) return
  const w = (img.naturalWidth / img.naturalHeight) * h
  ctx.drawImage(img, x - w / 2, y - h, w, h)
}

export function shadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  ctx.fillStyle = 'rgba(8,10,30,0.35)'
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
}

export function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, `rgba(${color},${a})`)
  g.addColorStop(1, `rgba(${color},0)`)
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

export function round(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export function drawPaw(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color
  const dot = (dx: number, dy: number, rx: number, ry: number) => {
    ctx.beginPath()
    ctx.ellipse(x + dx * r, y + dy * r, rx * r, ry * r, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  dot(0, 0.4, 0.55, 0.45)
  dot(-0.7, -0.15, 0.2, 0.28)
  dot(-0.26, -0.55, 0.2, 0.3)
  dot(0.26, -0.55, 0.2, 0.3)
  dot(0.7, -0.15, 0.2, 0.28)
}
