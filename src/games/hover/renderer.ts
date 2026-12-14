import { image } from '../../assets.ts'
import { mulberry32 } from '../rng.ts'
import type { HoverLevel } from './levels.ts'
import { speedAt, type HoverSim, type Obstacle, type Pickup } from './sim.ts'

/** Abstand Kamera–Figur in Metern: bestimmt, wie schnell Dinge mit der Entfernung kleiner werden */
const CAM = 9
const VIEW_FAR = 120
/** Abstand der Häuser/Palmen am Streckenrand in Metern */
const PROP_STEP = 6
const ROAD_HALF = 1.62

interface Theme {
  sky: [string, string] | null
  haze: string
  road: [string, string]
  /** Grünstreifen neben der Leitplanke */
  side: [string, string]
  /** Kanal dahinter */
  water: [string, string]
  tower: string[]
  night: number
}

const THEMES: Record<HoverLevel['mood'], Theme> = {
  day: { sky: null, haze: '#cfeaff', road: ['#4a546c', '#535e78'], side: ['#3fa64a', '#4cb757'], water: ['#2aa3cf', '#37b3dc'], tower: ['#4f6fc0', '#7a5cc4', '#3f8fc4'], night: 0.25 },
  gold: { sky: ['#ffd79a', '#ffc6a0'], haze: '#ffd9a8', road: ['#544f66', '#5f5973'], side: ['#6f9a3c', '#7dab47'], water: ['#e08f6a', '#ee9f74'], tower: ['#7d55b5', '#b0568f', '#5666bd'], night: 0.5 },
  dusk: { sky: ['#a67be0', '#ff9fae'], haze: '#e6a9d6', road: ['#413a63', '#4b4371'], side: ['#3d6a6e', '#47797b'], water: ['#7a4fb8', '#8a5cc6'], tower: ['#4b3f86', '#5b3f8c', '#3f4c92'], night: 0.8 },
  night: { sky: ['#29307f', '#5a58b8'], haze: '#5a5cb4', road: ['#272a50', '#2f335f'], side: ['#1f5560', '#25626c'], water: ['#1c3a94', '#2345a8'], tower: ['#2b2c68', '#38296f', '#243a73'], night: 1 },
}

const NEON = ['#29e6ff', '#ff4fd8', '#b46bff', '#ffd23f', '#4dffa1']

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  size: number
  color: string
  sprite?: string
}

interface Prop {
  lane: number
  kind: 'tower' | 'palm' | 'sign' | 'bush'
  color: string
  neon: string
  w: number
  h: number
  seed: number
}

export class HoverRenderer {
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D
  private w = 390
  private h = 844
  private dpr = 1
  private time = 0
  private shake = 0
  private lean = 0
  private sparks: Spark[] = []
  private props = new Map<number, Prop>()
  private camX = 0

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')!
  }

  resize(w: number, h: number) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.w = w
    this.h = h
    this.canvas.width = Math.round(w * this.dpr)
    this.canvas.height = Math.round(h * this.dpr)
  }

  // ---------- Perspektive ----------

  private get horizon() {
    return this.h * 0.36
  }
  private get feet() {
    return this.h * 0.755
  }
  private get laneW() {
    return this.w * 0.265
  }
  /** Pixel pro Meter Höhe, direkt an der Figur */
  private get unit() {
    return this.w * 0.235
  }

  /** dz = Meter vor der Figur */
  private scale(dz: number) {
    return CAM / (CAM + Math.max(dz, -CAM * 0.62))
  }
  private px(lane: number, p: number) {
    return this.w / 2 + (lane * this.laneW - this.camX) * p
  }
  private py(p: number, up = 0) {
    return this.horizon + (this.feet - this.horizon) * p - up * this.unit * p
  }

  // ---------- Ereignisse ----------

  handle(s: HoverSim) {
    const x = this.px(s.x, 1)
    const y = this.py(1, s.y)
    for (const e of s.events) {
      if (e === 'coin') this.burst(x, y - 70, 6, '#ffd23f', 150)
      if (e === 'crystal') this.burst(x, y - 80, 10, '#d59bff', 190)
      if (e === 'boost') this.burst(x, y - 40, 22, '#6fe3ff', 330)
      if (e === 'flag') this.burst(x, y - 120, 24, '#ffe27a', 330)
      if (e === 'chest') {
        this.burst(x, y - 60, 18, '#ffd23f', 280)
        this.sparks.push({ x, y: y - 90, vx: 0, vy: -60, life: 0, max: 0.8, size: 130, color: '', sprite: 'fx/chest_reward' })
      }
      if (e === 'land') this.burst(x, y, 8, '#8fe9ff', 130)
      if (e === 'smash') {
        this.burst(x, y - 70, 20, '#ff8a5c', 380)
        this.shake = 0.15
      }
      if (e === 'hit') {
        this.shake = 0.4
        this.sparks.push({ x, y: y - 90, vx: 0, vy: 0, life: 0, max: 0.35, size: 170, color: '', sprite: 'fx/hit' })
      }
      if (e === 'won') for (let i = 0; i < 5; i++) this.burst(this.w * Math.random(), this.h * (0.2 + Math.random() * 0.3), 16, NEON[i], 260)
    }
  }

  private burst(x: number, y: number, n: number, color: string, speed: number) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4
      const v = speed * (0.6 + Math.random() * 0.6)
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0, max: 0.5, size: 5, color })
    }
  }

  // ---------- Bild ----------

  render(s: HoverSim, dt: number) {
    const { ctx } = this
    this.time += dt
    const theme = THEMES[s.def.mood]
    this.camX += (s.x * this.laneW * 0.42 - this.camX) * Math.min(1, dt * 9)
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt)
      ctx.translate((Math.random() - 0.5) * this.shake * 34, (Math.random() - 0.5) * this.shake * 34)
    }

    // 1 Himmel · 2 Skyline · 3 Straße · 4 Streckenrand + Hindernisse · 5 Tempo-Streifen
    this.drawSky(s, theme)
    this.drawSkyline(theme)
    this.drawRoad(s, theme)
    this.drawObjects(s, theme)
    this.drawSparks(dt)
    this.drawSpeed(s)
  }

  private drawSky(s: HoverSim, theme: Theme) {
    const { ctx, w } = this
    const bottom = this.horizon + 40
    ctx.fillStyle = theme.haze
    ctx.fillRect(-30, -30, w + 60, this.h + 60)
    const img = image('parallax/hover_far')
    if (img.naturalWidth) {
      // langsam wachsend = wir nähern uns der fernen Stadt
      const near = 1.12 + Math.min(1, s.z / s.def.goalM) * 0.14
      // oberer Bildteil: schwebende Stadt und Planet; die Brücke unten verschwindet im Dunst
      const iw = w * 1.08 * near
      const ih = (iw * img.naturalHeight) / img.naturalWidth
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, w / 2 - iw / 2 - this.camX * 0.12, bottom - ih * 0.74, iw, ih)
    }
    if (theme.sky) {
      const g = ctx.createLinearGradient(0, 0, 0, bottom)
      g.addColorStop(0, theme.sky[0])
      g.addColorStop(1, theme.sky[1])
      ctx.globalCompositeOperation = 'multiply'
      ctx.fillStyle = g
      ctx.fillRect(-30, -30, w + 60, bottom + 30)
      ctx.globalCompositeOperation = 'source-over'
    }
    const mist = ctx.createLinearGradient(0, bottom - 130, 0, bottom)
    mist.addColorStop(0, hexA(theme.haze, 0))
    mist.addColorStop(1, hexA(theme.haze, 0.95))
    ctx.fillStyle = mist
    ctx.fillRect(-30, bottom - 130, w + 60, 132)
  }

  private drawSkyline(theme: Theme) {
    const { ctx, w } = this
    const rng = mulberry32(21)
    const base = this.horizon + 14
    const shift = -this.camX * 0.28
    for (let x = -70; x < w + 70; ) {
      const bw = 16 + rng() * 26
      const toMiddle = Math.abs(x + bw / 2 - w / 2) / (w / 2)
      const bh = 22 + rng() * 34 + toMiddle * 78
      ctx.fillStyle = mix(theme.tower[Math.floor(rng() * 3)], theme.haze, 0.45)
      ctx.fillRect(x + shift, base - bh, bw, bh)
      if (rng() < 0.4) ctx.fillRect(x + shift + bw / 2 - 1.5, base - bh - 14, 3, 14)
      ctx.fillStyle = hexA(NEON[Math.floor(rng() * NEON.length)], 0.35 + theme.night * 0.5)
      for (let y = base - bh + 6; y < base - 10; y += 9) if (rng() < 0.6) ctx.fillRect(x + shift + 4, y, bw - 8, 2.5)
      x += bw + rng() * 8
    }
  }

  private quad(p0: number, p1: number, x0: number, x1: number) {
    const { ctx } = this
    ctx.beginPath()
    ctx.moveTo(this.px(x0, p0), this.py(p0))
    ctx.lineTo(this.px(x1, p0), this.py(p0))
    ctx.lineTo(this.px(x1, p1), this.py(p1))
    ctx.lineTo(this.px(x0, p1), this.py(p1))
    ctx.closePath()
  }

  private drawRoad(s: HoverSim, theme: Theme) {
    const { ctx } = this
    const seg = 5
    const first = Math.floor((s.z - CAM * 0.6) / seg)
    const last = Math.ceil((s.z + VIEW_FAR) / seg)
    for (let i = last; i >= first; i--) {
      const z0 = i * seg - s.z
      const p0 = this.scale(z0)
      const p1 = this.scale(z0 + seg)
      const odd = ((i % 2) + 2) % 2
      const fade = Math.min(1, Math.max(0, (z0 - 55) / 65))
      ctx.fillStyle = mix(theme.water[odd], theme.haze, fade)
      this.quad(p0, p1, -40, 40)
      ctx.fill()
      for (const side of [-1, 1]) {
        ctx.fillStyle = mix(theme.side[odd], theme.haze, fade)
        this.quad(p0, p1, side * 1.9, side * 2.95)
        ctx.fill()
        // Sandsteinkante zum Wasser und zur Straße
        ctx.fillStyle = mix(odd ? '#e9b35c' : '#d69a45', theme.haze, fade)
        this.quad(p0, p1, side * 1.86, side * 2.02)
        ctx.fill()
        this.quad(p0, p1, side * 2.92, side * 3.06)
        ctx.fill()
      }
      // Lichtreflexe auf dem Wasser
      if (z0 < 60) {
        ctx.fillStyle = `rgba(255,255,255,${0.35 * (1 - z0 / 60)})`
        for (const side of [-1, 1]) {
          const at = side * (3.5 + (((i * 37) % 11) + 11) % 11 * 0.22)
          const q = this.scale(z0 + 1.4 + Math.sin(this.time * 2 + i) * 0.5)
          ctx.fillRect(this.px(at, q), this.py(q), this.laneW * 0.4 * q, Math.max(1, 3 * q))
        }
      }
      // leuchtende Randleiste mit Leitplanke
      for (const side of [-1, 1]) {
        ctx.fillStyle = mix(odd ? '#eef4ff' : '#c9d3ea', theme.haze, fade)
        this.quad(p0, p1, side * ROAD_HALF, side * (ROAD_HALF + 0.26))
        ctx.fill()
      }
      ctx.fillStyle = mix(theme.road[odd], theme.haze, fade)
      this.quad(p0, p1, -ROAD_HALF, ROAD_HALF)
      ctx.fill()
      // Spurlinien
      for (const x of [-ROAD_HALF + 0.05, -0.5, 0.5, ROAD_HALF - 0.05]) {
        const edge = Math.abs(x) > 1
        if (!edge && odd) continue
        ctx.fillStyle = hexA('#5fe3ff', (1 - fade) * 0.28)
        this.quad(p0, p1, x - 0.07, x + 0.07)
        ctx.fill()
        ctx.fillStyle = hexA(edge ? '#49d8ff' : '#b9f3ff', 1 - fade)
        this.quad(p0, p1, x - 0.028, x + 0.028)
        ctx.fill()
      }
    }
  }

  // ---------- Streckenrand ----------

  private propAt(id: number): Prop {
    let p = this.props.get(id)
    if (!p) {
      const rng = mulberry32(id * 6007 + 11)
      const side = id % 2 ? 1 : -1
      const r = rng()
      const kind = r < 0.42 ? 'tower' : r < 0.68 ? 'palm' : r < 0.88 ? 'bush' : 'sign'
      p = {
        kind,
        lane: side * (kind === 'tower' ? 3.7 + rng() * 0.8 : 2.38 + rng() * 0.25),
        color: String(Math.floor(rng() * 3)),
        neon: NEON[Math.floor(rng() * NEON.length)],
        w: 1.5 + rng() * 0.7,
        h: kind === 'tower' ? 3.6 + rng() * 4.4 : 2.1 + rng() * 0.7,
        seed: rng(),
      }
      this.props.set(id, p)
    }
    return p
  }

  private drawObjects(s: HoverSim, theme: Theme) {
    const list: { dz: number; draw: () => void }[] = []
    const from = Math.floor((s.z - CAM * 0.5) / PROP_STEP)
    const to = Math.floor((s.z + VIEW_FAR * 0.8) / PROP_STEP)
    for (let i = from; i <= to; i++) {
      for (const side of [0, 1]) {
        const dz = i * PROP_STEP + side * (PROP_STEP / 2) - s.z
        const prop = this.propAt(i * 2 + side + 1000)
        list.push({ dz, draw: () => this.drawProp(prop, dz, theme) })
      }
    }
    for (const o of s.track.obstacles) {
      const dz = o.z - s.z
      if (dz < -CAM * 0.5 || dz > VIEW_FAR * 0.8) continue
      if (o.kind !== 'block') list.push({ dz: dz + 5, draw: () => this.drawJumpHint(o, dz) })
      list.push({ dz, draw: () => this.drawObstacle(o, dz, s) })
    }
    for (const p of s.track.pickups) {
      const dz = p.z - s.z
      if (dz < -CAM * 0.5 || dz > VIEW_FAR * 0.8) continue
      if (p.taken && p.kind !== 'flag') continue
      list.push({ dz, draw: () => this.drawPickup(p, dz) })
    }
    const goal = s.track.goalZ - s.z
    if (goal < VIEW_FAR * 0.8) list.push({ dz: goal, draw: () => this.drawGoal(goal) })
    list.push({ dz: 0, draw: () => this.drawFox(s) })
    list.sort((a, b) => b.dz - a.dz)
    for (const item of list) item.draw()
  }

  /** Ferne Dinge tauchen weich aus dem Dunst auf */
  private fadeIn(dz: number) {
    return Math.min(1, Math.max(0, (VIEW_FAR * 0.8 - dz) / 22))
  }

  private drawProp(o: Prop, dz: number, theme: Theme) {
    const { ctx } = this
    const p = this.scale(dz)
    const x = this.px(o.lane, p)
    const y = this.py(p)
    const u = this.unit * p
    if (x < -u * 4 || x > this.w + u * 4) return
    ctx.globalAlpha = this.fadeIn(dz)
    const fade = Math.min(0.75, Math.max(0, dz / 110))
    if (o.kind === 'tower') {
      const w = o.w * this.laneW * 0.62 * p
      const h = o.h * u
      const body = mix(theme.tower[Number(o.color)], theme.haze, fade)
      // zur Straße zeigende Seitenwand
      const pb = this.scale(dz + 5)
      const inner = o.lane < 0 ? x + w / 2 : x - w / 2
      const innerLane = o.lane + (o.lane < 0 ? 1 : -1) * o.w * 0.31
      const bx = this.px(innerLane, pb)
      ctx.fillStyle = mix(body, '#0b1030', 0.28)
      ctx.beginPath()
      ctx.moveTo(inner, y)
      ctx.lineTo(inner, y - h)
      ctx.lineTo(bx, this.py(pb) - o.h * this.unit * pb)
      ctx.lineTo(bx, this.py(pb))
      ctx.closePath()
      ctx.fill()
      const face = ctx.createLinearGradient(0, y - h, 0, y)
      face.addColorStop(0, mix(body, '#ffffff', 0.15))
      face.addColorStop(1, mix(body, '#141a45', 0.3))
      ctx.fillStyle = face
      ctx.fillRect(x - w / 2, y - h, w, h)
      ctx.fillStyle = mix(body, '#ffffff', 0.25)
      ctx.fillRect(x - w / 2, y - h, w, Math.max(2, h * 0.02))
      // Fensterreihen
      const rows = Math.round(o.h * 2.2)
      ctx.fillStyle = hexA('#ffe9a8', 0.3 + theme.night * 0.55)
      for (let r = 1; r < rows; r++) {
        for (let c = 0; c < 4; c++) {
          if (((r * 7 + c * 13 + Math.floor(o.seed * 97)) % 5) < 2) continue
          ctx.fillRect(x - w / 2 + w * (0.12 + c * 0.2), y - h + (h * r) / rows, w * 0.13, (h / rows) * 0.45)
        }
      }
      // Neonband und Dachantenne
      const band = y - h * (0.55 + o.seed * 0.25)
      ctx.fillStyle = hexA(o.neon, 0.3)
      ctx.fillRect(x - w / 2, band - u * 0.1, w, u * 0.32)
      ctx.fillStyle = o.neon
      ctx.fillRect(x - w / 2, band, w, u * 0.12)
      ctx.fillRect(x - u * 0.03, y - h - u * 0.5, u * 0.06, u * 0.5)
      glow(ctx, x, y - h - u * 0.5, u * 0.22, rgb(o.neon).join(','), 0.9)
      // Neonkante zur Straße
      ctx.fillStyle = hexA(o.neon, 0.35)
      ctx.fillRect(inner - u * 0.08, y - h, u * 0.16, h)
      ctx.fillStyle = o.neon
      ctx.fillRect(inner - u * 0.025, y - h, u * 0.05, h)
    } else if (o.kind === 'palm') {
      drawPalm(ctx, x, y, o.h * u, o.seed, fade, theme.haze)
    } else if (o.kind === 'bush') {
      const green = ['#2c8a3a', '#3fa548', '#5fc257']
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = mix(green[i % 3], theme.haze, fade)
        ctx.beginPath()
        ctx.arc(x + (i - 2) * u * 0.2, y - u * (0.16 + (i % 2) * 0.16), u * 0.24, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = o.neon
      for (const [fx, fy] of [[-0.3, 0.34], [0.08, 0.46], [0.34, 0.28]]) {
        ctx.beginPath()
        ctx.arc(x + fx * u, y - fy * u, u * 0.05, 0, Math.PI * 2)
        ctx.fill()
      }
    } else {
      // Leuchtschild mit Pfote
      const w = 1.25 * u
      const h = 1.5 * u
      ctx.fillStyle = '#2a3154'
      ctx.fillRect(x - u * 0.06, y - u * 1.2, u * 0.12, u * 1.2)
      round(ctx, x - w / 2, y - u * 1.1 - h, w, h, u * 0.14)
      ctx.fillStyle = '#1a1f4d'
      ctx.fill()
      ctx.lineWidth = Math.max(1, u * 0.07)
      ctx.strokeStyle = o.neon
      ctx.stroke()
      drawPaw(ctx, x, y - u * 1.1 - h / 2, u * 0.4, o.neon)
    }
    ctx.globalAlpha = 1
  }

  // ---------- Hindernisse ----------

  /** Leuchtpfeile auf der Straße: hier springen! */
  private drawJumpHint(o: Obstacle, dz: number) {
    if (dz < 2) return
    const { ctx } = this
    const lanes = o.kind === 'laser' ? [-1, 0, 1] : [o.lane]
    const pulse = 0.45 + 0.35 * Math.sin(this.time * 8)
    ctx.fillStyle = hexA('#ffe45c', pulse * this.fadeIn(dz))
    for (const lane of lanes) {
      for (const off of [3.2, 4.8]) {
        const a = this.scale(dz - off)
        const b = this.scale(dz - off + 0.9)
        const c = this.scale(dz - off + 0.5)
        const d = this.scale(dz - off - 0.4)
        ctx.beginPath()
        ctx.moveTo(this.px(lane - 0.26, d), this.py(d))
        ctx.lineTo(this.px(lane, c), this.py(c))
        ctx.lineTo(this.px(lane + 0.26, d), this.py(d))
        ctx.lineTo(this.px(lane + 0.26, a), this.py(a))
        ctx.lineTo(this.px(lane, b), this.py(b))
        ctx.lineTo(this.px(lane - 0.26, a), this.py(a))
        ctx.closePath()
        ctx.fill()
      }
    }
  }

  private drawObstacle(o: Obstacle, dz: number, s: HoverSim) {
    const { ctx } = this
    const p = this.scale(dz)
    const u = this.unit * p
    const y = this.py(p)
    ctx.globalAlpha = this.fadeIn(dz)
    if (o.smashedAt >= 0) {
      // im Boost weggeflogen
      const t = s.time - o.smashedAt
      if (t < 0.7) {
        ctx.save()
        ctx.globalAlpha = 1 - t / 0.7
        ctx.translate(this.px(o.lane, 1) + (o.lane - s.x || 0.6) * 260 * t, this.py(1) - 500 * t + 300 * t * t)
        ctx.rotate(t * 9)
        drawCrate(ctx, 0, 40, this.laneW * 0.62, this.laneW * 0.62)
        ctx.restore()
      }
      ctx.globalAlpha = 1
      return
    }
    if (o.kind === 'block') {
      const x = this.px(o.lane, p)
      const w = this.laneW * 0.84 * p
      // Deckel sichtbar, weil wir leicht von oben schauen
      const pb = this.scale(dz + 1.1)
      const hgt = 1.5 * u
      shadow(ctx, x, y, w * 0.62, u * 0.1)
      ctx.fillStyle = '#59627f'
      ctx.beginPath()
      ctx.moveTo(x - w / 2, y - hgt)
      ctx.lineTo(x + w / 2, y - hgt)
      const xb = this.px(o.lane, pb)
      const yb = this.py(pb) - 1.5 * this.unit * pb
      const wb = (w / p) * pb
      ctx.lineTo(xb + wb / 2, yb)
      ctx.lineTo(xb - wb / 2, yb)
      ctx.closePath()
      ctx.fill()
      drawCrate(ctx, x, y, w, hgt / 2)
      drawCrate(ctx, x, y - hgt / 2, w, hgt / 2)
    } else if (o.kind === 'hurdle') {
      const x = this.px(o.lane, p)
      drawHurdle(ctx, x, y, this.laneW * 0.88 * p, u)
    } else {
      this.drawLaser(p, u, y)
    }
    ctx.globalAlpha = 1
  }

  private drawLaser(p: number, u: number, y: number) {
    const { ctx } = this
    const l = this.px(-ROAD_HALF, p)
    const r = this.px(ROAD_HALF, p)
    const flick = 0.75 + 0.25 * Math.sin(this.time * 30)
    for (const up of [0.18, 0.46]) {
      const yy = y - up * u
      ctx.fillStyle = `rgba(255,40,60,${0.28 * flick})`
      ctx.fillRect(l, yy - u * 0.11, r - l, u * 0.22)
      ctx.fillStyle = `rgba(255,90,90,${0.9 * flick})`
      ctx.fillRect(l, yy - u * 0.045, r - l, u * 0.09)
      ctx.fillStyle = '#ffe9e6'
      ctx.fillRect(l, yy - u * 0.016, r - l, u * 0.032)
    }
    // Pfosten aus der Laser-Schranke des Hindernisbogens (linke/rechte Bildhälfte)
    const img = image('hover/laser')
    if (!img.naturalWidth) return
    const cut = img.naturalWidth * 0.26
    const h = u * 1.15
    const w = (cut / img.naturalHeight) * h
    ctx.drawImage(img, 0, 0, cut, img.naturalHeight, l - w * 0.6, y - h, w, h)
    ctx.drawImage(img, img.naturalWidth - cut, 0, cut, img.naturalHeight, r - w * 0.4, y - h, w, h)
  }

  // ---------- Sammeln ----------

  private drawPickup(o: Pickup, dz: number) {
    const { ctx } = this
    const p = this.scale(dz)
    const u = this.unit * p
    const x = this.px(o.lane, p)
    const ground = this.py(p)
    const bob = Math.sin(this.time * 4 + o.z) * 0.06
    const y = this.py(p, o.y + bob)
    ctx.globalAlpha = this.fadeIn(dz)
    if (o.kind === 'coin') {
      shadow(ctx, x, ground, u * 0.2, u * 0.05)
      const spin = Math.abs(Math.cos(this.time * 4 + o.z * 0.35))
      const name = spin > 0.82 ? 'fx/coin_1' : spin > 0.4 ? 'fx/coin_2' : 'fx/coin_3'
      sprite(ctx, name, x, y, u * 0.52)
    } else if (o.kind === 'crystal') {
      glow(ctx, x, y, u * 0.62, '200,120,255', 0.6)
      sprite(ctx, 'fx/crystal', x, y, u * 0.78)
    } else if (o.kind === 'boost') {
      const r = u * 0.42
      glow(ctx, x, y, u * 0.95, '70,200,255', 0.7 + Math.sin(this.time * 6) * 0.2)
      ctx.fillStyle = '#1769e0'
      ctx.strokeStyle = '#c9f5ff'
      ctx.lineWidth = Math.max(1, r * 0.14)
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      drawBolt(ctx, x, y, r * 0.72)
    } else if (o.kind === 'chest') {
      shadow(ctx, x, ground, u * 0.5, u * 0.1)
      glow(ctx, x, ground - u * 0.4, u * 0.8, '255,215,90', 0.45)
      spriteBottom(ctx, 'fx/chest_closed', x, ground + u * 0.06, u * 0.95)
    } else {
      // Fahne in der Streckenmitte: beide Straßenränder + Leuchtstreifen über alle Spuren
      const l = this.px(-ROAD_HALF - 0.1, p)
      const r = this.px(ROAD_HALF + 0.1, p)
      ctx.fillStyle = o.taken ? 'rgba(120,255,150,0.75)' : 'rgba(255,220,90,0.75)'
      ctx.fillRect(l, ground - u * 0.05, r - l, u * 0.12)
      const f = o.taken ? 'fx/flag_done' : 'fx/flag'
      spriteBottom(ctx, f, l, ground, u * 1.15)
      spriteBottom(ctx, f, r, ground, u * 1.15)
    }
    ctx.globalAlpha = 1
  }

  private drawGoal(dz: number) {
    const { ctx } = this
    const p = this.scale(dz)
    const u = this.unit * p
    const y = this.py(p)
    const l = this.px(-ROAD_HALF - 0.15, p)
    const r = this.px(ROAD_HALF + 0.15, p)
    const top = y - u * 3.1
    ctx.globalAlpha = this.fadeIn(dz)
    glow(ctx, (l + r) / 2, y - u * 1.4, (r - l) * 0.7, '120,230,255', 0.5)
    for (const x of [l, r]) {
      ctx.fillStyle = '#2b3566'
      ctx.fillRect(x - u * 0.17, top, u * 0.34, y - top)
      ctx.fillStyle = '#55e4ff'
      ctx.fillRect(x - u * 0.04, top, u * 0.08, y - top)
    }
    // Zielbanner im Schachmuster
    const size = (r - l) / 14
    for (let i = 0; i < 14; i++) {
      for (let j = 0; j < 3; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#ffffff' : '#1b2140'
        ctx.fillRect(l + i * size, top + j * size, size + 0.5, size + 0.5)
      }
    }
    ctx.strokeStyle = '#ffd23f'
    ctx.lineWidth = Math.max(1, u * 0.06)
    ctx.strokeRect(l, top, r - l, size * 3)
    ctx.globalAlpha = 1
  }

  // ---------- Fynnox ----------

  private drawFox(s: HoverSim) {
    const { ctx } = this
    const x = this.px(s.x, 1)
    const ground = this.py(1)
    const won = s.phase === 'won'
    const img = image(won ? 'hover/jump' : 'hover/back')
    if (!img.naturalWidth) return
    shadow(ctx, x, ground + 6, this.w * 0.13 * (1 - Math.min(0.45, s.y * 0.25)), 10)

    const target = Math.max(-1, Math.min(1, (s.lane - s.x) * 1.6)) * 0.26
    this.lean += (target - this.lean) * 0.25
    if (s.invulnerable > 0 && s.boost <= 0 && s.phase === 'running' && Math.floor(s.invulnerable * 12) % 2 === 0) return

    const w = this.w * (won ? 0.46 : 0.345)
    const h = (w * img.naturalHeight) / img.naturalWidth
    const hover = s.onGround ? Math.sin(this.time * 5) * 3 : 0
    const squash = s.machine.state === 'landing' ? 0.94 : 1
    const foot = ground - s.y * this.unit + hover + 8

    ctx.save()
    ctx.translate(x, foot)
    ctx.rotate(this.lean)
    ctx.scale(1, squash)
    // Das Board steht im Bild etwas rechts der Mitte
    const left = won ? -w / 2 : -w * 0.6
    if (!won) {
      const power = s.boost > 0 ? 2.6 : s.phase === 'running' ? 1 : 0.6
      for (const [jx, jy] of [[0.5, 0.965], [0.86, 0.86]]) {
        this.drawJet(left + jx * w, -h + jy * h, w * 0.085, power)
      }
    }
    if (s.boost > 0) glow(ctx, 0, -h * 0.45, w * 1.05, '90,220,255', 0.5)
    ctx.drawImage(img, left, -h, w, h)
    ctx.restore()
  }

  private drawJet(x: number, y: number, r: number, power: number) {
    const { ctx } = this
    const len = r * (2.6 + Math.sin(this.time * 40 + x) * 0.5) * power
    const g = ctx.createLinearGradient(0, y, 0, y + len)
    g.addColorStop(0, 'rgba(225,252,255,0.95)')
    g.addColorStop(0.3, 'rgba(70,190,255,0.75)')
    g.addColorStop(1, 'rgba(40,130,255,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(x - r, y)
    ctx.quadraticCurveTo(x - r * 0.7, y + len * 0.6, x, y + len)
    ctx.quadraticCurveTo(x + r * 0.7, y + len * 0.6, x + r, y)
    ctx.closePath()
    ctx.fill()
    glow(ctx, x, y, r * 2.2, '140,235,255', 0.8)
  }

  private drawSparks(dt: number) {
    const { ctx } = this
    this.sparks = this.sparks.filter((k) => (k.life += dt) < k.max)
    for (const k of this.sparks) {
      k.x += k.vx * dt
      k.y += k.vy * dt
      const a = 1 - k.life / k.max
      ctx.globalAlpha = a
      if (k.sprite) sprite(ctx, k.sprite, k.x, k.y, k.size)
      else {
        ctx.fillStyle = k.color
        ctx.beginPath()
        ctx.arc(k.x, k.y, k.size * a + 1, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.globalAlpha = 1
  }

  /** Streifen am Bildrand: je schneller, desto mehr */
  private drawSpeed(s: HoverSim) {
    if (s.phase !== 'running') return
    const { ctx, w, h } = this
    const strength = s.boost > 0 ? 1 : Math.max(0, (speedAt(s.z, s.def) - 14) / 22)
    const n = s.boost > 0 ? 26 : Math.round(strength * 14)
    ctx.lineCap = 'round'
    const cx = w / 2
    const cy = this.horizon
    for (let i = 0; i < n; i++) {
      const rng = mulberry32(i * 31 + Math.floor(this.time * 14 + i * 0.37) * 977)
      const a = rng() * Math.PI * 2
      const r0 = w * (0.62 + rng() * 0.35)
      const r1 = r0 + w * (0.12 + rng() * 0.25)
      ctx.strokeStyle = s.boost > 0 ? `rgba(160,240,255,${0.25 + rng() * 0.4})` : `rgba(255,255,255,${0.1 + rng() * 0.2})`
      ctx.lineWidth = 1 + rng() * 2
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 1.2)
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 1.2)
      ctx.stroke()
    }
    if (s.boost > 0) {
      const v = ctx.createRadialGradient(cx, h * 0.5, w * 0.4, cx, h * 0.5, h * 0.62)
      v.addColorStop(0, 'rgba(60,200,255,0)')
      v.addColorStop(1, 'rgba(60,200,255,0.32)')
      ctx.fillStyle = v
      ctx.fillRect(0, 0, w, h)
    }
  }
}

// ---------- Zeichenhilfen ----------

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const mixCache = new Map<string, string>()
/** t = 0: a, t = 1: b */
function mix(a: string, b: string, t: number): string {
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

function hexA(hex: string, a: number): string {
  return `rgba(${rgb(hex).join(',')},${Math.max(0, a).toFixed(3)})`
}

function sprite(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, h: number) {
  const img = image(name)
  if (!img.naturalWidth) return
  const w = (img.naturalWidth / img.naturalHeight) * h
  ctx.drawImage(img, x - w / 2, y - h / 2, w, h)
}

function spriteBottom(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, h: number) {
  const img = image(name)
  if (!img.naturalWidth) return
  const w = (img.naturalWidth / img.naturalHeight) * h
  ctx.drawImage(img, x - w / 2, y - h, w, h)
}

function shadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  ctx.fillStyle = 'rgba(8,10,30,0.35)'
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, `rgba(${color},${a})`)
  g.addColorStop(1, `rgba(${color},0)`)
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

function round(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Metallkiste mit rotem Leuchtkreuz: hier kommt man nicht drüber */
function drawCrate(ctx: CanvasRenderingContext2D, x: number, bottom: number, w: number, h: number) {
  const l = x - w / 2
  const t = bottom - h
  round(ctx, l, t, w, h, w * 0.07)
  ctx.fillStyle = '#23283c'
  ctx.fill()
  ctx.lineWidth = Math.max(1, w * 0.055)
  ctx.strokeStyle = '#7d88a8'
  ctx.stroke()
  ctx.fillStyle = '#f0a529'
  const c = w * 0.12
  ctx.fillRect(l, t, c, c * 0.5)
  ctx.fillRect(l + w - c, t, c, c * 0.5)
  ctx.lineCap = 'round'
  for (const [width, color] of [[0.24, 'rgba(255,70,50,0.35)'], [0.14, '#ff4b3a'], [0.05, '#ffb3a3']] as [number, string][]) {
    ctx.lineWidth = Math.max(1, w * width)
    ctx.strokeStyle = color
    ctx.beginPath()
    ctx.moveTo(x - w * 0.25, t + h * 0.22)
    ctx.lineTo(x + w * 0.25, t + h * 0.78)
    ctx.moveTo(x + w * 0.25, t + h * 0.22)
    ctx.lineTo(x - w * 0.25, t + h * 0.78)
    ctx.stroke()
  }
}

/** Niedrige gelb-schwarze Hürde: drüberspringen */
function drawHurdle(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, u: number) {
  const l = x - w / 2
  const top = y - u * 0.56
  const beam = u * 0.3
  shadow(ctx, x, y, w * 0.55, u * 0.07)
  ctx.fillStyle = '#39415f'
  ctx.fillRect(l, top, w * 0.12, y - top)
  ctx.fillRect(l + w * 0.88, top, w * 0.12, y - top)
  ctx.save()
  round(ctx, l - w * 0.02, top, w * 1.04, beam, beam * 0.2)
  ctx.fillStyle = '#ffc21f'
  ctx.fill()
  ctx.clip()
  ctx.fillStyle = '#20243a'
  for (let i = -1; i < 6; i++) {
    const sx = l + i * w * 0.24
    ctx.beginPath()
    ctx.moveTo(sx, top + beam)
    ctx.lineTo(sx + w * 0.12, top + beam)
    ctx.lineTo(sx + w * 0.24, top)
    ctx.lineTo(sx + w * 0.12, top)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
  ctx.fillStyle = '#6fe8ff'
  ctx.fillRect(l, top + beam + u * 0.04, w, u * 0.05)
}

function drawPaw(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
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

function drawBolt(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.moveTo(x + r * 0.25, y - r)
  ctx.lineTo(x - r * 0.6, y + r * 0.15)
  ctx.lineTo(x - r * 0.05, y + r * 0.15)
  ctx.lineTo(x - r * 0.25, y + r)
  ctx.lineTo(x + r * 0.6, y - r * 0.2)
  ctx.lineTo(x + r * 0.05, y - r * 0.2)
  ctx.closePath()
  ctx.fill()
}

function drawPalm(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, seed: number, fade: number, haze: string) {
  const bend = (seed - 0.5) * h * 0.3
  ctx.strokeStyle = mix('#8a6238', haze, fade)
  ctx.lineCap = 'round'
  ctx.lineWidth = h * 0.075
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.quadraticCurveTo(x + bend * 0.2, y - h * 0.5, x + bend, y - h * 0.8)
  ctx.stroke()
  const greens = ['#2f8f3a', '#43ab45', '#63c552']
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI * 1.08 + (i / 7) * Math.PI * 1.16
    const tx = x + bend + Math.cos(a) * h * 0.42
    const ty = y - h * 0.8 + Math.sin(a) * h * 0.26 + h * 0.1
    const mx = x + bend + Math.cos(a) * h * 0.24
    const my = y - h * 0.8 + Math.sin(a) * h * 0.34 - h * 0.06
    ctx.fillStyle = mix(greens[i % 3], haze, fade)
    ctx.beginPath()
    ctx.moveTo(x + bend, y - h * 0.8)
    ctx.quadraticCurveTo(mx, my - h * 0.07, tx, ty)
    ctx.quadraticCurveTo(mx, my + h * 0.08, x + bend, y - h * 0.8)
    ctx.fill()
  }
}
