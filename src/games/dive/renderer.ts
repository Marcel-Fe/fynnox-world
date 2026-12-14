import { image } from '../../assets.ts'
import { hexA, mix, sprite, spriteBottom } from '../draw.ts'
import { mulberry32 } from '../rng.ts'
import { THEMES, layer, paintBubble, paintGlow, paintGoal, paintLedge, paintRuins, paintWall, type Painted, type Theme } from './reef.ts'
import { HALF_WIDTH, LOW_AIR, MAX_VX, foxScreenY, jellyX, type Current, type DiveSim, type Hazard, type Pickup } from './sim.ts'

type Ctx = CanvasRenderingContext2D

/** Wie stark sich jede Ebene mitbewegt (1 = Spielebene) */
const SPEED = { far: 0.16, ruins: 0.45, fish: 0.7, front: 1.55 }
const WALL_M = 13
/** Tiefe der Wasseroberfläche (Fynnox startet schon darunter) */
const SURFACE = -5.2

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
  bubble?: boolean
}

export class DiveRenderer {
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: Ctx
  private w = 390
  private h = 844
  private dpr = 1
  private time = 0
  private shake = 0
  /** Blickrichtung −1 … 1: dreht weich durch die Mitte */
  private facing = 1
  private pitch = 0.72
  private swim = 0
  private gasp = 0
  private sparks: Spark[] = []
  private trail = 0
  private theme: Theme = THEMES.lagoon
  private mood = ''
  // einmal gemalte Flächen
  private backdrop: { img: HTMLCanvasElement; h: number }[] = []
  private ruins: HTMLCanvasElement[] = []
  private walls: Painted[] = []
  private goal: Painted | null = null
  private ledges = new Map<Hazard, Painted>()
  private ray: HTMLCanvasElement | null = null
  private frontWeed: HTMLCanvasElement | null = null
  private dusk: HTMLCanvasElement | null = null
  private bubble = paintBubble(96)
  private glows = new Map<string, HTMLCanvasElement>()

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')!
  }

  resize(w: number, h: number) {
    // Beim App-Wechsel oder Drehen meldet der Browser kurz Größe 0 – dann gilt die alte weiter
    if (w < 50 || h < 50) return
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.w = w
    this.h = h
    this.canvas.width = Math.round(w * this.dpr)
    this.canvas.height = Math.round(h * this.dpr)
    this.mood = ''
  }

  // ---------- Lage im Bild ----------

  /** Bildpunkte pro Meter */
  private get u() {
    return this.w / (HALF_WIDTH * 2)
  }
  private px(x: number) {
    return this.w / 2 + x * this.u
  }
  /** Höhe von Fynnox im Bild; kurz vor dem Ziel sinkt er tiefer, damit das Schatztor ins Bild kommt */
  private foxY(s: DiveSim) {
    const base = foxScreenY(this.w, this.h)
    const t = Math.min(1, Math.max(0, (s.y - (s.track.goalY - 5)) / 5))
    return base + (this.h * 0.56 - base) * t * t * (3 - 2 * t)
  }

  // ---------- Flächen vormalen ----------

  private prepare(s: DiveSim) {
    this.mood = s.def.mood
    this.theme = THEMES[s.def.mood]
    const { w, h, u, dpr, theme } = this
    this.ledges.clear()
    this.walls = [1, 2, 3].map((i) => paintWall(WALL_M, u, dpr, theme, s.def.goalM + i))
    this.ruins = [1, 2].map((i) => paintRuins(w, h * 1.15, 1, theme, i))
    this.goal = paintGoal(w * 1.02, u, dpr, theme)
    this.ray = this.paintRay()
    this.frontWeed = paintFrontWeed(u, theme)
    this.dusk = theme.dark > 0 ? paintDusk(w, h, theme) : null
    this.backdrop = []
  }

  private ledgeArt(h: Extract<Hazard, { kind: 'ledge' }>): Painted {
    let art = this.ledges.get(h)
    if (!art) {
      art = paintLedge(h.side < 0 ? h.edge + HALF_WIDTH : HALF_WIDTH - h.edge, this.u, this.dpr, this.theme, Math.floor(h.y * 10) + h.side)
      this.ledges.set(h, art)
    }
    return art
  }

  /** Felsen schon malen, bevor sie gebraucht werden: je Bild einen, meist noch vor dem Start */
  private paintAhead(s: DiveSim) {
    const next = s.track.hazards.find((h) => h.kind === 'ledge' && h.y > s.y && !this.ledges.has(h))
    if (next?.kind === 'ledge') this.ledgeArt(next)
  }

  /** Ebenen-Bilder weich ausblenden, damit sie ohne Naht ineinander übergehen */
  private prepareBackdrop() {
    if (this.backdrop.length) return
    const names = ['parallax/dive_far', 'parallax/dive_back', 'parallax/dive_mid']
    const imgs = names.map(image)
    if (imgs.some((i) => !i.naturalWidth)) return
    this.backdrop = imgs.map((src, n) => {
      // Wasseroberfläche nur im obersten Bild zeigen
      const cut = n === 0 ? 0 : src.naturalHeight * 0.16
      const sh = src.naturalHeight * 0.93 - cut
      const iw = this.w * 1.16
      const ih = (iw * sh) / src.naturalWidth
      const [img, g] = layer(iw, ih, 1)
      g.imageSmoothingQuality = 'high'
      g.drawImage(src, 0, cut, src.naturalWidth, sh, 0, 0, iw, ih)
      g.globalCompositeOperation = 'source-atop'
      g.fillStyle = hexA(this.theme.water[1], 0.2 + this.theme.dark * 0.6)
      g.fillRect(0, 0, iw, ih)
      g.globalCompositeOperation = 'destination-in'
      const fade = g.createLinearGradient(0, 0, 0, ih)
      fade.addColorStop(0, n === 0 ? '#000' : 'rgba(0,0,0,0)')
      fade.addColorStop(0.28, '#000')
      fade.addColorStop(0.72, '#000')
      fade.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = fade
      g.fillRect(0, 0, iw, ih)
      return { img, h: ih }
    })
  }

  private paintRay() {
    const [img, g] = layer(160, 700, 1)
    const grad = g.createLinearGradient(0, 0, 0, 700)
    grad.addColorStop(0, 'rgba(255,255,255,0.5)')
    grad.addColorStop(0.5, 'rgba(220,250,255,0.18)')
    grad.addColorStop(1, 'rgba(220,250,255,0)')
    g.fillStyle = grad
    for (const inset of [0, 14, 28]) {
      g.globalAlpha = 0.45
      g.beginPath()
      g.moveTo(60 + inset * 0.4, 0)
      g.lineTo(100 - inset * 0.4, 0)
      g.lineTo(160 - inset, 700)
      g.lineTo(inset, 700)
      g.fill()
    }
    return img
  }

  private glow(x: number, y: number, r: number, color: string, a = 1) {
    let img = this.glows.get(color)
    if (!img) this.glows.set(color, (img = paintGlow(color)))
    const old = this.ctx.globalAlpha
    this.ctx.globalAlpha = old * a
    this.ctx.drawImage(img, x - r, y - r, r * 2, r * 2)
    this.ctx.globalAlpha = old
  }

  // ---------- Ereignisse ----------

  handle(s: DiveSim) {
    const x = this.px(s.x)
    const y = this.foxY(s)
    for (const e of s.events) {
      if (e === 'coin') this.burst(x, y, 6, '#ffd23f', 150)
      if (e === 'crystal') this.burst(x, y, 12, '#d59bff', 200)
      if (e === 'flag') this.burst(x, y, 24, '#ffe27a', 330)
      if (e === 'oxygen') this.bubbles(x, y, 16, 150)
      if (e === 'chest') {
        this.burst(x, y, 18, '#ffd23f', 280)
        this.bubbles(x, y, 8, 120)
        this.sparks.push({ x, y: y - 50, vx: 0, vy: -50, life: 0, max: 0.9, size: 120, color: '', sprite: 'fx/chest_reward' })
      }
      if (e === 'hit') {
        this.shake = 0.35
        this.bubbles(x, y, 14, 220)
        if (!s.events.includes('noair')) this.sparks.push({ x, y, vx: 0, vy: 0, life: 0, max: 0.35, size: 150, color: '', sprite: 'fx/hit' })
      }
      if (e === 'lowair' || e === 'noair') this.gasp = 1
      if (e === 'won') for (const c of ['#ffd23f', '#6fe3ff', '#ff7db8', '#8dff9c']) this.burst(this.w * (0.2 + Math.random() * 0.6), y - 60 - Math.random() * 120, 16, c, 260)
    }
  }

  private burst(x: number, y: number, n: number, color: string, speed: number) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4
      const v = speed * (0.6 + Math.random() * 0.6)
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0, max: 0.5, size: 5, color })
    }
  }

  private bubbles(x: number, y: number, n: number, speed: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const v = speed * (0.3 + Math.random() * 0.7)
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 140, life: 0, max: 0.7 + Math.random() * 0.5, size: 8 + Math.random() * 16, color: '', bubble: true })
    }
  }

  // ---------- Bild ----------

  render(s: DiveSim, dt: number) {
    if (!this.w) return
    if (this.mood !== s.def.mood) this.prepare(s)
    this.prepareBackdrop()
    this.paintAhead(s)
    const { ctx, dpr } = this
    this.time += dt
    const fy = this.foxY(s)
    const sy = (y: number) => fy + (y - s.y) * this.u
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt)
      ctx.translate((Math.random() - 0.5) * this.shake * 30, (Math.random() - 0.5) * this.shake * 30)
    }

    // 1 Wasser · 2 ferne Stadt · 3 Ruinen · 4 Fische · 5 Riff mit allem zum Spielen · 6 Pflanzen ganz vorn
    this.drawWater(s)
    this.drawBackdrop(s)
    this.drawRays(s)
    this.drawRuins(s)
    this.drawFish(s)
    this.drawAmbientBubbles(s, 0.8, 9, 0.5)
    this.drawSurface(sy(SURFACE))
    for (const c of s.track.currents) this.drawCurrent(c, sy)
    this.drawWalls(s, fy)
    this.drawGoal(s, sy)
    if (this.dusk) this.drawDusk(s, fy)
    for (const h of s.track.hazards) this.drawHazard(h, s, sy)
    for (const p of s.track.pickups) this.drawPickup(p, s, sy)
    this.drawFox(s, fy, dt)
    this.drawSparks(dt, s)
    this.drawFront(s)
    this.drawAmbientBubbles(s, 1.3, 5, 1)
  }

  private depth(s: DiveSim) {
    return Math.min(1, s.y / s.def.goalM)
  }

  private drawWater(s: DiveSim) {
    const { ctx, w, h, theme } = this
    const p = this.depth(s)
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, mix(theme.water[0], theme.waterDeep[0], p))
    g.addColorStop(1, mix(theme.water[1], theme.waterDeep[1], p))
    ctx.fillStyle = g
    ctx.fillRect(-20, -20, w + 40, h + 40)
  }

  private drawBackdrop(s: DiveSim) {
    if (!this.backdrop.length) return
    const { ctx, w, h } = this
    const shift = -s.x * 3 - w * 0.08
    const scroll = s.y * this.u * SPEED.far
    ctx.imageSmoothingQuality = 'high'
    // oben die ferne Stadt mit dem Wal, danach wechseln sich Ruinen und Säulen ab
    let y = this.h * 0.02 - scroll
    for (let i = 0; y < h; i++) {
      const tile = this.backdrop[i === 0 ? 0 : 1 + ((i - 1) % 2)]
      if (y + tile.h > 0) {
        const flip = i % 4 > 1
        ctx.save()
        ctx.globalAlpha = 0.92
        if (flip) {
          ctx.translate(w, 0)
          ctx.scale(-1, 1)
        }
        ctx.drawImage(tile.img, flip ? -shift - w * 0.16 : shift, y, w * 1.16, tile.h)
        ctx.restore()
      }
      y += tile.h * 0.74
    }
  }

  private drawRays(s: DiveSim) {
    if (!this.ray) return
    const { ctx, w, h } = this
    const strength = (1 - this.theme.dark * 0.9) * (1 - this.depth(s) * 0.55)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 4; i++) {
      ctx.save()
      ctx.globalAlpha = strength * (0.35 + 0.2 * Math.sin(this.time * 0.7 + i * 1.9))
      ctx.translate(w * (0.14 + i * 0.26) + Math.sin(this.time * 0.25 + i) * 18, -30)
      ctx.rotate(0.22 - i * 0.12 + Math.sin(this.time * 0.3 + i * 2) * 0.03)
      ctx.drawImage(this.ray, -70, 0, 140, h * 0.95)
      ctx.restore()
    }
    ctx.restore()
  }

  private drawRuins(s: DiveSim) {
    const { ctx, w, h } = this
    const size = h * 1.15
    const scroll = s.y * this.u * SPEED.ruins
    const first = Math.floor(scroll / size)
    ctx.globalAlpha = 0.85
    for (let i = first; i * size - scroll < h; i++) ctx.drawImage(this.ruins[i & 1], -s.x * 5, i * size - scroll, w, size)
    ctx.globalAlpha = 1
  }

  /** Alle paar Meter zieht ein kleiner Schwarm vorbei */
  private drawFish(s: DiveSim) {
    const { ctx, w, h, u } = this
    const gap = h * 0.8
    const scroll = s.y * u * SPEED.fish
    for (let i = Math.floor((scroll - 80) / gap); i * gap - scroll < h + 80; i++) {
      const rng = mulberry32(i * 77 + s.def.goalM)
      const dir = rng() < 0.5 ? -1 : 1
      const speed = 26 + rng() * 22
      const color = ['#ffd23f', '#ff9a3d', '#7df0ff', '#ff8fc7'][Math.floor(rng() * 4)]
      const span = w + 260
      const lead = (((this.time * speed + rng() * span) % span) + span) % span
      const y = i * gap + gap * 0.5 - scroll
      for (let k = 0; k < 6; k++) {
        const fx = (dir > 0 ? lead - 130 : w + 130 - lead) - dir * (k % 3) * 26 - dir * Math.floor(k / 3) * 13
        const fyy = y + Math.floor(k / 3) * 20 + (k % 3) * 7 + Math.sin(this.time * 2 + k) * 4
        drawSmallFish(ctx, fx, fyy, 8 + (k % 2) * 2, dir, color, Math.sin(this.time * 9 + k * 2))
      }
    }
  }

  private drawAmbientBubbles(s: DiveSim, speed: number, n: number, size: number) {
    const { ctx, w, h } = this
    const span = h + 60
    for (let i = 0; i < n; i++) {
      const rng = mulberry32(i * 313 + n)
      const x0 = rng() * w
      const r = (5 + rng() * 9) * size
      const rise = this.time * (28 + rng() * 34) + s.y * this.u * speed
      const y = span - ((((rng() * span + rise) % span) + span) % span) - 30
      ctx.globalAlpha = 0.7
      ctx.drawImage(this.bubble, x0 + Math.sin(this.time * 1.4 + i) * 8 - r, y - r, r * 2, r * 2)
    }
    ctx.globalAlpha = 1
  }

  private drawSurface(y: number) {
    if (y < -60) return
    const { ctx, w } = this
    const sky = ctx.createLinearGradient(0, y - 160, 0, y)
    sky.addColorStop(0, '#9fe3ff')
    sky.addColorStop(1, '#f2fdff')
    const wave = (off: number) => {
      ctx.beginPath()
      ctx.moveTo(-20, -40)
      ctx.lineTo(w + 20, -40)
      for (let x = w + 20; x >= -20; x -= 13) ctx.lineTo(x, y + off + Math.sin(x * 0.035 + this.time * 1.6 + off) * 5)
      ctx.closePath()
    }
    ctx.fillStyle = 'rgba(255,255,255,0.35)'
    wave(16)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.65)'
    wave(6)
    ctx.fill()
    ctx.fillStyle = sky
    wave(0)
    ctx.fill()
  }

  private drawWalls(s: DiveSim, fy: number) {
    const { ctx, w, u } = this
    const size = WALL_M * u
    const top = s.y * u - fy
    // Das Riff beginnt erst unter der Wasseroberfläche
    const surface = (SURFACE + 0.2) * u - top
    ctx.save()
    ctx.beginPath()
    ctx.rect(-40, surface, w + 80, this.h - surface + 40)
    ctx.clip()
    for (let i = Math.max(-1, Math.floor(top / size)); i * size - top < this.h; i++) {
      const y = i * size - top
      const left = this.walls[(i + 3) % 3]
      const right = this.walls[(i + 1) % 3]
      ctx.drawImage(left.img, -u * 0.1, y, left.w, left.h)
      ctx.save()
      ctx.translate(w + u * 0.1, y)
      ctx.scale(-1, 1)
      ctx.drawImage(right.img, 0, 0, right.w, right.h)
      ctx.restore()
      for (let k = 0; k < 4; k++) {
        const rng = mulberry32(i * 100 + k)
        const side = k % 2 ? 1 : -1
        const x = side < 0 ? u * (0.15 + rng() * 0.35) : w - u * (0.15 + rng() * 0.35)
        this.drawKelp(x, y + size * ((k + 0.7) / 4), u * (2.2 + rng() * 1.4), rng() * 6, side)
      }
    }
    ctx.restore()
  }

  private drawKelp(x: number, y: number, len: number, seed: number, side: number) {
    if (y < -20 || y - len > this.h) return
    const { ctx } = this
    const n = 8
    const color = mix(this.theme.moss, '#0b3d52', this.theme.dark * 0.6)
    // drei breite, gewellte Blätter: hinten dunkel, vorn hell
    for (let k = 0; k < 3; k++) {
      const long = len * (1 - k * 0.2)
      const wide = len * 0.062
      const lean = -side * (0.04 + k * 0.1)
      const at = (i: number): [number, number] => {
        const t = i / n
        const sway = Math.sin(this.time * 1.4 + seed + k + t * 4.2) * t * len * 0.09
        return [x + lean * t * long * 1.6 + sway, y - t * long]
      }
      const width = (i: number) => wide * Math.sin(Math.PI * (0.12 + 0.88 * (i / n))) * (1 + 0.25 * Math.sin(i * 2.1 + seed))
      const blade = ctx.createLinearGradient(0, y, 0, y - long)
      blade.addColorStop(0, mix(color, '#063040', 0.6 - k * 0.15))
      blade.addColorStop(1, mix(color, '#d8ff9e', 0.1 + k * 0.18))
      ctx.fillStyle = blade
      ctx.beginPath()
      for (let i = 0; i <= n; i++) {
        const [a, b] = at(i)
        if (i) ctx.lineTo(a - width(i), b)
        else ctx.moveTo(a - width(i), b)
      }
      for (let i = n; i >= 0; i--) {
        const [a, b] = at(i)
        ctx.lineTo(a + width(i), b)
      }
      ctx.fill()
      ctx.strokeStyle = 'rgba(225,255,190,0.35)'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      for (let i = 0; i < n; i++) ctx.lineTo(...at(i))
      ctx.stroke()
    }
  }

  private drawCurrent(c: Current, sy: (y: number) => number) {
    const top = sy(c.y)
    const bottom = sy(c.y + c.h)
    if (bottom < 0 || top > this.h) return
    const { ctx, w, u } = this
    const g = ctx.createLinearGradient(0, top - u * 0.4, 0, bottom + u * 0.4)
    g.addColorStop(0, 'rgba(190,240,255,0)')
    g.addColorStop(0.2, 'rgba(190,240,255,0.34)')
    g.addColorStop(0.8, 'rgba(190,240,255,0.34)')
    g.addColorStop(1, 'rgba(190,240,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, top - u * 0.4, w, bottom - top + u * 0.8)
    const flow = this.time * 150 * c.dir
    const wrap = (v: number, span: number) => ((v % span) + span) % span
    ctx.lineCap = 'round'
    for (let i = 0; i < 12; i++) {
      const y = top + (bottom - top) * ((i + 0.5) / 12)
      const swell = u * (0.16 + (i % 3) * 0.07)
      ctx.strokeStyle = `rgba(225,250,255,${0.3 + ((i * 7) % 5) * 0.11})`
      ctx.lineWidth = 1.4 + ((i * 5) % 4) * 0.9
      ctx.beginPath()
      for (let x = -10; x <= w + 10; x += 14) ctx.lineTo(x, y + Math.sin((x - flow * 0.8) * 0.021 + i * 0.35) * swell)
      ctx.stroke()
    }
    // schnelle Blasen zeigen die Richtung auch ohne Pfeile
    for (let i = 0; i < 10; i++) {
      const rng = mulberry32(i * 19 + Math.floor(c.y))
      const r = 3 + rng() * 6
      const x = wrap(flow * (1 + rng() * 0.6) + rng() * 900, w + 40) - 20
      ctx.drawImage(this.bubble, x, top + (bottom - top) * rng(), r * 2, r * 2)
    }
    // Große Pfeile: hier siehst du, wohin es dich schiebt
    const rows = Math.max(1, Math.round((bottom - top) / (u * 1.9)))
    for (let r = 0; r < rows; r++) {
      const y = top + (bottom - top) * ((r + 0.5) / rows)
      for (let i = 0; i < 3; i++) {
        const x = wrap(flow * 0.55 + i * (w / 3 + 40) + r * 90, w + 120) - 60
        drawArrow(ctx, x, y, u * 0.5, c.dir)
      }
    }
  }

  private drawHazard(h: Hazard, s: DiveSim, sy: (y: number) => number) {
    const { ctx, u } = this
    const y = sy(h.y)
    if (y < -u * 3 || y > this.h + u * 2.2) {
      if (y < -u * 3) this.ledges.delete(h)
      return
    }
    if (h.kind === 'ledge') {
      const art = this.ledgeArt(h)
      ctx.save()
      ctx.translate(this.px(h.edge), y)
      if (h.side > 0) ctx.scale(-1, 1)
      ctx.drawImage(art.img, art.ox, art.oy, art.w, art.h)
      ctx.restore()
    } else if (h.kind === 'urchin') {
      const breathe = 1 + Math.sin(this.time * 2.4 + h.x) * 0.03
      const x = this.px(h.x)
      this.glow(x, y, u * 1.35, '#ff4f6d', 0.3 + this.theme.dark * 0.4)
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(Math.sin(this.time * 0.9 + h.x * 2) * 0.12)
      ctx.scale(breathe, breathe)
      sprite(ctx, 'dive/urchin', 0, 0, u * 1.85)
      ctx.restore()
    } else {
      const x = this.px(jellyX(h, s.time))
      const beat = Math.sin(this.time * 4 + h.phase)
      this.glow(x, y, u * 1.5, '#c48bff', 0.45 + this.theme.dark * 0.5)
      ctx.save()
      ctx.translate(x, y + beat * u * 0.07)
      ctx.rotate(Math.cos(s.time * h.w + h.phase) * 0.16)
      ctx.scale(1 - beat * 0.05, 1 + beat * 0.07)
      sprite(ctx, 'dive/jelly', 0, 0, u * 1.9)
      ctx.restore()
    }
  }

  private drawPickup(p: Pickup, s: DiveSim, sy: (y: number) => number) {
    const { ctx, u } = this
    const y = sy(p.y)
    if ((p.taken && p.kind !== 'flag') || y < -u * 2 || y > this.h + u * 2) return
    const bob = Math.sin(this.time * 3 + p.y) * u * 0.07
    const x = this.px(p.x)
    if (p.kind === 'coin') {
      const spin = Math.abs(Math.cos(this.time * 3 + p.y * 0.5))
      sprite(ctx, spin > 0.82 ? 'fx/coin_1' : spin > 0.4 ? 'fx/coin_2' : 'fx/coin_3', x, y + bob, u * 0.86)
    } else if (p.kind === 'crystal') {
      this.glow(x, y, u * 1.2, '#d08bff', 0.8)
      sprite(ctx, 'fx/crystal', x, y + bob, u * 1.35)
    } else if (p.kind === 'oxygen') {
      // Bei wenig Luft leuchtet die nächste Blase stärker
      const need = s.oxygen < LOW_AIR + 0.1
      const pulse = 0.5 + 0.5 * Math.sin(this.time * (need ? 8 : 4))
      this.glow(x, y, u * (need ? 2.3 : 1.7), '#8ff4ff', 0.75)
      ctx.strokeStyle = `rgba(225,252,255,${0.75 - pulse * 0.55})`
      ctx.lineWidth = u * 0.07
      ctx.beginPath()
      ctx.arc(x, y + bob, u * (0.85 + pulse * 0.35), 0, Math.PI * 2)
      ctx.stroke()
      sprite(ctx, 'dive/oxygen', x, y + bob, u * 1.55)
    } else if (p.kind === 'chest') {
      this.glow(x, y, u * 1.7, '#ffd75a', 0.7)
      sprite(ctx, 'fx/chest_closed', x, y + bob, u * 1.35)
      ctx.drawImage(this.bubble, x - u * 1.15, y + bob - u * 1.15, u * 2.3, u * 2.3)
    } else {
      // Fahne in der Mitte der Strecke: Lichterkette quer durchs Riff
      const l = u * 0.75
      const r = this.w - u * 0.75
      const on = p.taken
      for (let i = 0; i <= 12; i++) {
        const t = i / 12
        const lx = l + (r - l) * t
        const ly = y + Math.sin(t * Math.PI) * u * 0.7 + Math.sin(this.time * 2 + i) * 2
        this.glow(lx, ly, u * 0.42, on ? '#7dffa0' : '#ffd95c', 0.95)
        ctx.fillStyle = on ? '#e2ffe9' : '#fff6cf'
        ctx.beginPath()
        ctx.arc(lx, ly, u * 0.09, 0, Math.PI * 2)
        ctx.fill()
      }
      const name = on ? 'fx/flag_done' : 'fx/flag'
      spriteBottom(ctx, name, l + u * 0.5, y + u * 0.6, u * 2)
      spriteBottom(ctx, name, r - u * 0.3, y + u * 0.6, u * 2)
    }
  }

  private drawGoal(s: DiveSim, sy: (y: number) => number) {
    const art = this.goal
    const { ctx, u } = this
    const ground = sy(s.track.goalY + 1.9)
    if (!art || ground + art.oy > this.h) return
    const x = this.w / 2
    ctx.drawImage(art.img, x + art.ox, ground + art.oy, art.w, art.h)
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.5)
    this.glow(x, ground - u * 2.4, u * (3 + pulse * 0.4), '#9df3ff', 0.75)
    for (const side of [-1, 1]) {
      this.glow(x + side * u * 3.35, ground - u * 0.4, u * 1.5, '#ffd75a', 0.8)
      spriteBottom(ctx, s.phase === 'won' ? 'fx/chest_reward' : 'fx/chest_open', x + side * u * 3.35, ground + u * 0.35, u * (s.phase === 'won' ? 2.4 : 1.9))
    }
  }

  /** In der Tiefe wird es am Rand dunkler; um Fynnox bleibt es hell */
  private drawDusk(s: DiveSim, fy: number) {
    const { ctx, w, h } = this
    ctx.globalAlpha = 0.35 + this.depth(s) * 0.65
    ctx.drawImage(this.dusk!, this.px(s.x) * 0.5 + w * 0.25 - w * 1.5, fy + h * 0.16 - h * 1.5, w * 3, h * 3)
    ctx.globalAlpha = 1
  }

  // ---------- Fynnox ----------

  private drawFox(s: DiveSim, fy: number, dt: number) {
    const { ctx, u } = this
    const x = this.px(s.x)
    const state = s.machine.state
    const running = s.phase === 'running'

    // Beim Steuern dreht er sich in die Richtung und legt sich flacher ins Wasser
    const push = s.vx / MAX_VX
    if (Math.abs(push) > 0.12) this.facing += (Math.sign(push) - this.facing) * Math.min(1, dt * 13)
    else this.facing += (Math.sign(this.facing || 1) - this.facing) * Math.min(1, dt * 13)
    const aim = s.phase === 'won' ? 0.1 : 0.72 - Math.abs(push) * 0.34
    this.pitch += (aim - this.pitch) * Math.min(1, dt * 8)
    this.swim += dt * (running ? 9 + Math.abs(push) * 6 : 6)
    this.gasp = Math.max(0, this.gasp - dt * 1.4)

    if (running) {
      this.trail -= dt
      if (this.trail <= 0) {
        this.trail = 0.16 + Math.random() * 0.14
        const back = -Math.sign(this.facing || 1)
        this.sparks.push({ x: x + back * u * 0.3, y: fy - u * 0.7, vx: back * 12 + (Math.random() - 0.5) * 20, vy: -60, life: 0, max: 1.2, size: 5 + Math.random() * 9, color: '', bubble: true })
      }
    }

    if (s.oxygen < LOW_AIR && running) this.glow(x, fy, u * 2.1, '#ff6b7d', 0.3 + 0.2 * Math.sin(this.time * 6))
    if (state === 'oxygen_gain') this.glow(x, fy, u * 2.6, '#9ff6ff', 1 - s.machine.time / 0.55)
    if (this.theme.dark > 0) this.glow(x, fy, u * 2.6, '#bdeaff', this.theme.dark * 0.5)

    const img = image(s.phase === 'won' ? 'dive/swim_big' : `dive/swim_${1 + (Math.floor(this.swim) % 8)}`)
    if (!img.naturalWidth) return
    const blink = running && s.invulnerable > 0 && state !== 'hit' && Math.floor(s.invulnerable * 12) % 2 === 0
    if (!blink) {
      const pop = state === 'pickup' ? 1 + Math.sin((s.machine.time / 0.25) * Math.PI) * 0.08 : state === 'oxygen_gain' ? 1 + Math.sin((s.machine.time / 0.55) * Math.PI) * 0.16 : 1
      const wobble = state === 'hit' ? Math.sin(s.machine.time * 26) * 0.4 * (1 - s.machine.time / 0.5) : Math.sin(this.time * 2.2) * 0.04
      const flat = Math.sign(this.facing || 1) * Math.max(0.18, Math.abs(this.facing))
      ctx.save()
      ctx.translate(x, fy + Math.sin(this.time * 2.6) * u * 0.06)
      ctx.scale(flat * pop, pop)
      if (s.phase === 'won') {
        const bh = u * 2.7
        const bw = (img.naturalWidth / img.naturalHeight) * bh
        ctx.rotate(Math.sin(this.time * 3) * 0.08)
        ctx.drawImage(img, -bw * 0.52, -bh * 0.55, bw, bh)
      } else {
        // Alle Schwimmbilder haben dieselbe Größe; gedreht wird um die Körpermitte
        const k = (u * 3.3) / 190
        ctx.rotate(this.pitch + wobble)
        ctx.drawImage(img, -112 * k, -116 * k, img.naturalWidth * k, img.naturalHeight * k)
      }
      ctx.restore()
    }

    if (this.gasp > 0) {
      // Luft wird knapp: kurze Denkblase statt Alarm
      ctx.globalAlpha = Math.min(1, this.gasp * 2)
      const by = fy - u * 2.1
      const bx = x + (s.x > 2 ? -1 : 1) * u * 1.2
      ctx.drawImage(this.bubble, bx - u * 0.95, by - u * 0.95, u * 1.9, u * 1.9)
      sprite(ctx, 'dive/oxygen', bx, by, u * 1.05)
      ctx.globalAlpha = 1
    }
    if (s.phase === 'caught') {
      // Keine Angst: eine große Blase bringt ihn nach oben
      const r = u * 2.2
      ctx.drawImage(this.bubble, x - r, fy - r, r * 2, r * 2)
    }
  }

  private drawSparks(dt: number, s: DiveSim) {
    const { ctx } = this
    const rise = s.phase === 'running' ? s.def.v0 * this.u * 0.5 : 0
    this.sparks = this.sparks.filter((k) => (k.life += dt) < k.max)
    for (const k of this.sparks) {
      k.x += k.vx * dt
      k.y += (k.vy - (k.bubble ? rise : 0)) * dt
      const a = 1 - k.life / k.max
      ctx.globalAlpha = k.bubble ? Math.min(1, a * 2) : a
      if (k.sprite) sprite(ctx, k.sprite, k.x, k.y, k.size)
      else if (k.bubble) ctx.drawImage(this.bubble, k.x - k.size / 2, k.y - k.size / 2, k.size, k.size)
      else {
        ctx.fillStyle = k.color
        ctx.beginPath()
        ctx.arc(k.x, k.y, k.size * a + 1, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.globalAlpha = 1
  }

  /** Große Pflanzen ganz nah an der Kamera: nur am Rand, damit nichts verdeckt wird */
  private drawFront(s: DiveSim) {
    if (!this.frontWeed) return
    const { ctx, w, h, u } = this
    const gap = h * 1.1
    const scroll = s.y * u * SPEED.front
    const size = u * 5.2
    for (let i = Math.floor(scroll / gap); i * gap - scroll < h + size; i++) {
      if (i < 1) continue
      const side = i % 2 ? 1 : -1
      ctx.save()
      ctx.translate(side < 0 ? -u * 0.75 : w + u * 0.75, i * gap - scroll + size * 0.5)
      ctx.scale(-side, 1)
      ctx.rotate(0.14 + Math.sin(this.time * 1.1 + i) * 0.05)
      ctx.globalAlpha = 0.8
      ctx.drawImage(this.frontWeed, -u * 0.6, -size, u * 2.6, size)
      ctx.restore()
    }
    ctx.globalAlpha = 1
  }
}

// ---------- Einzelteile ----------

function paintFrontWeed(u: number, t: Theme): HTMLCanvasElement {
  const w = u * 2.6
  const h = u * 5.2
  const [img, g] = layer(w, h, 1)
  const dark = mix(t.waterDeep[1], '#03122e', 0.55)
  for (const [x, len, lean] of [[0.3, 4.9, 0.5], [0.75, 4, 0.75], [1.15, 2.8, 0.95]]) {
    const body = g.createLinearGradient(0, h - len * u, 0, h)
    body.addColorStop(0, mix(dark, t.moss, 0.35))
    body.addColorStop(1, dark)
    g.fillStyle = body
    const x0 = x * u
    g.beginPath()
    g.moveTo(x0 - u * 0.26, h)
    g.bezierCurveTo(x0 - u * 0.55, h - len * u * 0.4, x0 + u * 0.4, h - len * u * 0.6, x0 + lean * u, h - len * u)
    g.bezierCurveTo(x0 + u * 0.9, h - len * u * 0.5, x0 + u * 0.05, h - len * u * 0.35, x0 + u * 0.26, h)
    g.fill()
  }
  return img
}

/** dreifach so groß wie das Bild, damit der helle Kreis mit Fynnox wandern kann */
function paintDusk(w: number, h: number, t: Theme): HTMLCanvasElement {
  const [img, g] = layer(w * 3, h * 3, 0.25)
  const shade = g.createRadialGradient(w * 1.5, h * 1.5, h * 0.2, w * 1.5, h * 1.5, h * 0.75)
  shade.addColorStop(0, hexA('#050a2c', 0))
  shade.addColorStop(1, hexA('#050a2c', t.dark * 1.1))
  g.fillStyle = shade
  g.fillRect(0, 0, w * 3, h * 3)
  return img
}

function drawSmallFish(ctx: Ctx, x: number, y: number, r: number, dir: number, color: string, wag: number) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(x, y, r * 1.25, r * 0.72, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(x - dir * r, y)
  ctx.lineTo(x - dir * r * 2, y - r * 0.75 + wag * r * 0.3)
  ctx.lineTo(x - dir * r * 2, y + r * 0.75 + wag * r * 0.3)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.fillRect(x - r * 0.12, y - r * 0.6, r * 0.26, r * 1.2)
  ctx.fillStyle = '#12213d'
  ctx.beginPath()
  ctx.arc(x + dir * r * 0.65, y - r * 0.12, r * 0.17, 0, Math.PI * 2)
  ctx.fill()
}

function drawArrow(ctx: Ctx, x: number, y: number, r: number, dir: number) {
  ctx.beginPath()
  ctx.moveTo(x + dir * r, y)
  ctx.lineTo(x, y - r * 0.85)
  ctx.lineTo(x, y - r * 0.36)
  ctx.lineTo(x - dir * r, y - r * 0.36)
  ctx.lineTo(x - dir * r, y + r * 0.36)
  ctx.lineTo(x, y + r * 0.36)
  ctx.lineTo(x, y + r * 0.85)
  ctx.closePath()
  ctx.fillStyle = 'rgba(255,255,255,0.9)'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(40,120,200,0.55)'
  ctx.stroke()
}
