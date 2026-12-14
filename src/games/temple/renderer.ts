import { image } from '../../assets.ts'
import { frameFor } from '../characterMachine.ts'
import { mulberry32 } from '../rng.ts'
import { GROUND, PLAYER_SCREEN_X, VIEW_H, type Sim, type SimEvent } from './sim.ts'

/** Oberer und unterer Bildrand in Welt-Einheiten; der Boden liegt bei gut drei Vierteln */
const TOP = GROUND - Math.round(VIEW_H * 0.765)
const BOTTOM = TOP + VIEW_H

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  size: number
  kind: 'spark' | 'sprite' | 'leaf'
  color?: string
  sprite?: string
  spin?: number
  rot?: number
  screen?: boolean
}

const MOOD: Record<Sim['def']['mood'], [string, string] | null> = {
  day: null,
  gold: ['#ffd9a0', '#ffe9c4'],
  dusk: ['#b58be0', '#ffb98f'],
  night: ['#2f3f8f', '#6f86c9'],
}

interface LayerTile {
  canvas: HTMLCanvasElement
  /** Kachelbreite in Welt-Einheiten */
  w: number
}

export class TempleRenderer {
  private ctx: CanvasRenderingContext2D
  private k = 1
  private viewW = 600
  private layers: { far?: LayerTile; back?: LayerTile; mid?: LayerTile; ground?: LayerTile } = {}
  private particles: Particle[] = []
  private shake = 0
  private boulderX = -80
  private boulderRot = 0
  private time = 0
  private slideDust = 0
  private readonly canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')!
  }

  resize(cssW: number, cssH: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.canvas.width = Math.round(cssW * dpr)
    this.canvas.height = Math.round(cssH * dpr)
    this.k = this.canvas.height / VIEW_H
    this.viewW = this.canvas.width / this.k
    this.layers = {
      far: this.buildFar(),
      back: this.buildTile(1800, 0.75, paintBack),
      mid: this.buildTile(1500, 1, paintMid),
      ground: this.buildTile(960, 1, paintGround),
    }
  }

  // ---------- Kacheln vorbereiten (einmal pro Größe) ----------

  private buildTile(w: number, res: number, paint: (g: CanvasRenderingContext2D, w: number) => void): LayerTile {
    const c = document.createElement('canvas')
    const s = this.k * res
    c.width = Math.ceil(w * s)
    c.height = Math.ceil(VIEW_H * s)
    const g = c.getContext('2d')!
    g.scale(s, s)
    g.translate(0, -TOP)
    paint(g, w)
    return { canvas: c, w }
  }

  private buildFar(): LayerTile | undefined {
    const img = image('parallax/temple_far')
    if (!img.complete || !img.naturalWidth) return undefined
    const h = GROUND + 60 - TOP
    const tileW = (img.naturalWidth / img.naturalHeight) * h
    return this.buildTile(tileW * 2, 0.6, (g) => {
      g.filter = 'blur(1.2px) saturate(1.1)'
      g.drawImage(img, 0, TOP, tileW, h)
      g.save()
      g.translate(tileW * 2, 0)
      g.scale(-1, 1)
      g.drawImage(img, 0, TOP, tileW, h)
      g.restore()
      g.filter = 'none'
      // Dunst unten für Tiefe
      const mist = g.createLinearGradient(0, TOP + h * 0.55, 0, TOP + h)
      mist.addColorStop(0, 'rgba(235,248,255,0)')
      mist.addColorStop(1, 'rgba(235,248,255,0.55)')
      g.fillStyle = mist
      g.fillRect(0, TOP, tileW * 2, h)
    })
  }

  private drawLayer(tile: LayerTile | undefined, camX: number, factor: number) {
    if (!tile) return
    const { ctx } = this
    const offset = -((camX * factor) % tile.w)
    for (let x = offset - (offset > 0 ? tile.w : 0); x < this.viewW; x += tile.w) {
      ctx.drawImage(tile.canvas, x, TOP, tile.w + 0.5, VIEW_H)
    }
  }

  // ---------- Ereignisse -> Effekte ----------

  handle(events: SimEvent[], s: Sim) {
    const px = s.x
    for (const e of events) {
      if (e === 'coin') this.burst(px + 30, s.y - 120, 7, '#ffd23f')
      if (e === 'crystal') {
        this.burst(px + 30, s.y - 140, 10, '#c77dff')
        this.sprite('fx/sparkle', px + 20, s.y - 180, 170, 0.6)
      }
      if (e === 'chest') {
        for (let i = 0; i < 9; i++) {
          this.particles.push({
            x: px + 60, y: GROUND - 90, vx: (Math.random() - 0.3) * 420, vy: -700 - Math.random() * 500,
            life: 0, max: 1.1, size: 46, kind: 'sprite', sprite: 'fx/coin_1', spin: 0, rot: 0,
          })
        }
        this.sprite('fx/sparkle', px + 60, GROUND - 160, 220, 0.8)
      }
      if (e === 'flag') this.sprite('fx/sparkle', px, GROUND - 260, 240, 0.9)
      if (e === 'hit') {
        this.shake = 0.35
        this.sprite('fx/hit', px + 30, s.y - 110, 210, 0.35)
      }
      if (e === 'land' || e === 'jump') this.sprite('fx/dust_small', px - 20, GROUND - 22, 90, 0.4, -120)
      if (e === 'caught') this.shake = 0.8
    }
  }

  private burst(x: number, y: number, n: number, color: string) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      this.particles.push({ x, y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260 - 120, life: 0, max: 0.45, size: 9, kind: 'spark', color })
    }
  }

  private sprite(name: string, x: number, y: number, size: number, max: number, vx = 0) {
    this.particles.push({ x, y, vx, vy: 0, life: 0, max, size, kind: 'sprite', sprite: name })
  }

  // ---------- Zeichnen ----------

  render(s: Sim, dt: number) {
    const { ctx } = this
    this.time += dt
    const camX = s.x - this.viewW * PLAYER_SCREEN_X

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = '#8fd0f2'
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height)
    ctx.setTransform(this.k, 0, 0, this.k, 0, -TOP * this.k)

    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt)
      const a = this.shake * 40
      ctx.translate((Math.random() - 0.5) * a, (Math.random() - 0.5) * a)
    }

    // 4 Parallax-Ebenen: farBackground / background / midground / foreground
    this.drawLayer(this.layers.far, camX, 0.06)
    this.drawLayer(this.layers.back, camX, 0.22)
    this.drawLayer(this.layers.mid, camX, 0.5)
    this.drawMood(s)
    this.drawGround(s, camX)

    ctx.save()
    ctx.translate(-camX, 0)
    this.drawGoal(s.level.goalX)
    this.drawPickups(s)
    this.drawHazards(s, camX)
    this.drawPlayer(s, dt)
    this.drawParticles(dt)
    ctx.restore()

    this.drawBoulder(s, dt)
    this.drawFront(camX)
  }

  /** Tageszeit je Level: färbt nur den Hintergrund, Hindernisse bleiben gut sichtbar */
  private drawMood(s: Sim) {
    const { ctx } = this
    const mood = MOOD[s.def.mood]
    if (!mood) return
    const g = ctx.createLinearGradient(0, TOP, 0, GROUND)
    g.addColorStop(0, mood[0])
    g.addColorStop(1, mood[1])
    ctx.save()
    ctx.globalCompositeOperation = 'multiply'
    ctx.fillStyle = g
    ctx.fillRect(0, TOP, this.viewW, VIEW_H)
    ctx.restore()
    if (s.def.mood !== 'night') return
    // Sterne und Mond
    const rng = mulberry32(99)
    ctx.fillStyle = '#fff8d6'
    for (let i = 0; i < 40; i++) {
      const r = 1.5 + rng() * 2.5
      ctx.globalAlpha = 0.4 + 0.5 * Math.abs(Math.sin(this.time * (0.6 + rng()) + i))
      ctx.beginPath()
      ctx.arc(rng() * this.viewW, TOP + rng() * 700, r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    const mx = this.viewW * 0.78
    const my = 40
    const glow = ctx.createRadialGradient(mx, my, 30, mx, my, 190)
    glow.addColorStop(0, 'rgba(255,246,205,0.9)')
    glow.addColorStop(0.3, 'rgba(255,246,205,0.35)')
    glow.addColorStop(1, 'rgba(255,246,205,0)')
    ctx.fillStyle = glow
    ctx.fillRect(mx - 190, my - 190, 380, 380)
    ctx.fillStyle = '#fff6cf'
    ctx.beginPath()
    ctx.arc(mx, my, 52, 0, Math.PI * 2)
    ctx.fill()
  }

  private drawGround(s: Sim, camX: number) {
    const { ctx } = this
    const tile = this.layers.ground
    if (!tile) return
    const gaps = s.level.hazards.filter((h) => h.kind === 'gap' && h.x + h.w > camX - 50 && h.x < camX + this.viewW + 50)
    ctx.save()
    if (gaps.length) {
      const p = new Path2D()
      p.rect(0, TOP, this.viewW, VIEW_H)
      for (const g of gaps) p.rect(g.x - camX, GROUND - 30, g.w, VIEW_H)
      ctx.clip(p, 'evenodd')
    }
    this.drawLayer(tile, camX, 1)
    ctx.restore()
    for (const g of gaps) {
      const x = g.x - camX
      const pit = ctx.createLinearGradient(0, GROUND, 0, BOTTOM)
      pit.addColorStop(0, '#2a1e12')
      pit.addColorStop(1, '#0b0805')
      ctx.fillStyle = pit
      ctx.fillRect(x, GROUND + 4, g.w, VIEW_H)
      // Kantenschatten
      ctx.fillStyle = 'rgba(0,0,0,0.35)'
      ctx.fillRect(x, GROUND, 14, VIEW_H)
      ctx.fillRect(x + g.w - 14, GROUND, 14, VIEW_H)
      const plank = image('traps/plank_3')
      if (plank.naturalWidth) ctx.drawImage(plank, x - 50, GROUND - 40, 120, 104)
    }
  }

  private drawGoal(goalX: number) {
    const { ctx } = this
    const x = goalX + 120
    // Tempeltor mit Licht am Ende der Strecke
    const glow = ctx.createRadialGradient(x + 130, GROUND - 200, 20, x + 130, GROUND - 200, 260)
    glow.addColorStop(0, 'rgba(255,240,170,0.95)')
    glow.addColorStop(1, 'rgba(255,240,170,0)')
    ctx.fillStyle = glow
    ctx.fillRect(x - 160, GROUND - 480, 580, 480)
    stoneBlock(ctx, x, GROUND - 420, 70, 420)
    stoneBlock(ctx, x + 190, GROUND - 420, 70, 420)
    stoneBlock(ctx, x - 20, GROUND - 470, 300, 70)
    const flag = image('fx/flag_done')
    if (flag.naturalWidth) ctx.drawImage(flag, goalX - 70, GROUND - 190, 210, 190 * (flag.naturalHeight / flag.naturalWidth) * 1.4)
  }

  private drawPickups(s: Sim) {
    const { ctx } = this
    const left = s.x - this.viewW
    const right = s.x + this.viewW
    const spin = ['fx/coin_1', 'fx/coin_2', 'fx/coin_3', 'fx/coin_4', 'fx/coin_5', 'fx/coin_4', 'fx/coin_3', 'fx/coin_2']
    for (const p of s.level.pickups) {
      if (p.x < left || p.x > right) continue
      if (p.kind === 'coin') {
        if (p.taken) continue
        const f = image(spin[Math.floor(this.time * 11 + p.x / 90) % spin.length])
        if (!f.naturalWidth) continue
        const h = 62
        const w = (f.naturalWidth / f.naturalHeight) * h
        ctx.drawImage(f, p.x - w / 2, p.y - h / 2 + Math.sin(this.time * 4 + p.x) * 4, w, h)
      } else if (p.kind === 'crystal') {
        if (p.taken) continue
        const bob = Math.sin(this.time * 3 + p.x) * 10
        const pulse = 0.55 + Math.sin(this.time * 5) * 0.25
        const glow = ctx.createRadialGradient(p.x, p.y + bob, 5, p.x, p.y + bob, 95)
        glow.addColorStop(0, `rgba(205,140,255,${pulse})`)
        glow.addColorStop(1, 'rgba(205,140,255,0)')
        ctx.fillStyle = glow
        ctx.fillRect(p.x - 100, p.y - 100 + bob, 200, 200)
        drawImg(ctx, 'fx/crystal', p.x, p.y + bob, 92)
      } else if (p.kind === 'chest') {
        const name = !p.taken ? 'fx/chest_closed' : s.time - p.takenAt < 0.35 ? 'fx/chest_open' : 'fx/chest_reward'
        drawImg(ctx, name, p.x, GROUND + 8, 128, true)
      } else if (p.kind === 'flag') {
        drawImg(ctx, p.taken ? 'fx/flag_done' : 'fx/flag', p.x, GROUND + 6, p.taken ? 210 : 150, true)
      }
    }
  }

  private drawHazards(s: Sim, camX: number) {
    const { ctx } = this
    for (const h of s.level.hazards) {
      if (h.x + h.w < camX - 100 || h.x > camX + this.viewW + 100) continue
      if (h.kind === 'spikes') drawSpikes(ctx, h.x, h.w)
      if (h.kind === 'crate') drawImg(ctx, 'traps/crate', h.x + h.w / 2, GROUND + 6, 124, true)
      if (h.kind === 'barrier') {
        stoneBlock(ctx, h.x - 26, h.top, 46, GROUND - h.top)
        stoneBlock(ctx, h.x + h.w - 20, h.top, 46, GROUND - h.top)
        const img = image('traps/barrier')
        if (img.naturalWidth) {
          const w = h.w + 60
          const ih = (img.naturalHeight / img.naturalWidth) * w
          ctx.drawImage(img, h.x - 30, h.bottom - ih * 0.78, w, ih)
        }
        // Warnstreifen-Balken oben
        ctx.fillStyle = '#5b4426'
        ctx.fillRect(h.x - 30, h.top - 18, h.w + 60, 26)
      }
    }
  }

  private drawPlayer(s: Sim, dt: number) {
    const { ctx } = this
    if (s.invulnerable > 0 && Math.floor(s.invulnerable * 12) % 2 === 0 && s.phase === 'running') return
    const name = `fynnox/${frameFor(s.machine)}`
    const img = image(name)
    if (!img.naturalWidth) return
    // gemeinsamer Maßstab der Animationsbögen: Laufbild ≈ 262 px -> 205 Einheiten
    const scale = name === 'fynnox/jump_happy' ? 240 / img.naturalHeight : 205 / 262
    const w = img.naturalWidth * scale
    const h = img.naturalHeight * scale
    // Schatten
    if (s.y <= GROUND + 2 || !s.falling) {
      const lift = Math.max(0, GROUND - s.y)
      ctx.fillStyle = `rgba(40,25,10,${0.32 - Math.min(0.25, lift / 1200)})`
      ctx.beginPath()
      ctx.ellipse(s.x, GROUND + 4, 62 - Math.min(35, lift / 10), 12, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.drawImage(img, s.x - w * 0.52, s.y - h + 6, w, h)

    // Rutsch-Staub
    if (s.slideLeft > 0 && s.onGround) {
      this.slideDust -= dt
      if (this.slideDust <= 0) {
        this.slideDust = 0.07
        this.sprite('fx/dust_small', s.x - 70, GROUND - 26, 70, 0.35, -260)
      }
    }
  }

  private drawParticles(dt: number) {
    const { ctx } = this
    this.particles = this.particles.filter((p) => (p.life += dt) < p.max)
    for (const p of this.particles) {
      p.x += p.vx * dt
      p.y += p.vy * dt
      if (p.kind === 'sprite' && p.spin !== undefined) p.vy += 1800 * dt
      const a = 1 - p.life / p.max
      ctx.globalAlpha = Math.max(0, a)
      if (p.kind === 'spark') {
        ctx.fillStyle = p.color!
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size * a + 2, 0, Math.PI * 2)
        ctx.fill()
      } else if (p.sprite) {
        const grow = p.spin === undefined ? 1 + p.life / p.max * 0.4 : 1
        drawImg(ctx, p.sprite, p.x, p.y, p.size * grow)
      }
      ctx.globalAlpha = 1
    }
  }

  private drawBoulder(s: Sim, dt: number) {
    const { ctx } = this
    // Felsen rückt mit jedem Treffer näher
    const target = s.phase === 'caught' ? this.viewW * PLAYER_SCREEN_X : s.phase === 'won' ? -420 : [-260, -20, -65, -140][Math.min(3, s.hearts)]
    this.boulderX += (target - this.boulderX) * Math.min(1, dt * (s.phase === 'caught' ? 6 : 2.2))
    const speed = s.phase === 'running' ? 520 : 120
    this.boulderRot += (speed * dt) / 190
    const r = 205
    const cx = this.boulderX
    const cy = GROUND - r + 18 + Math.abs(Math.sin(this.time * 7)) * 6
    // Staubwolke hinter dem Felsen
    const dust = image('fx/dust_big')
    if (dust.naturalWidth) {
      ctx.globalAlpha = 0.85
      ctx.drawImage(dust, cx - r * 1.5, GROUND - 170, 300, 300 * (dust.naturalHeight / dust.naturalWidth))
      ctx.globalAlpha = 1
    }
    const img = image('traps/boulder')
    if (img.naturalWidth) {
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(this.boulderRot)
      ctx.drawImage(img, -r * 1.06, -r, r * 2.12, r * 2 * (img.naturalHeight / img.naturalWidth) * 1.06)
      ctx.restore()
    }
    // Bröckchen
    if (s.phase === 'running' && Math.random() < dt * 8) {
      this.particles.push({
        x: s.x - this.viewW * PLAYER_SCREEN_X + cx + 120, y: GROUND - 40, vx: 200 + Math.random() * 200, vy: -300 - Math.random() * 300,
        life: 0, max: 0.7, size: 10 + Math.random() * 8, kind: 'spark', color: '#8a7a64',
      })
    }
  }

  private drawFront(camX: number) {
    const { ctx } = this
    // Vordergrund-Blätter: schneller als der Boden -> starker Tiefeneindruck
    const factor = 1.35
    const spacing = 1300
    const base = Math.floor((camX * factor) / spacing) - 1
    for (let i = base; i < base + 4; i++) {
      const rng = mulberry32(i * 7919 + 13)
      const x = i * spacing - camX * factor + rng() * 400
      const left = rng() < 0.5
      drawLeaves(ctx, x, BOTTOM + 40, 0.5 + rng() * 0.2, left)
    }
    // leichte Vignette
    const v = ctx.createRadialGradient(this.viewW / 2, TOP + VIEW_H * 0.45, VIEW_H * 0.35, this.viewW / 2, TOP + VIEW_H * 0.5, VIEW_H * 0.85)
    v.addColorStop(0, 'rgba(0,0,0,0)')
    v.addColorStop(1, 'rgba(10,20,10,0.35)')
    ctx.fillStyle = v
    ctx.fillRect(0, TOP, this.viewW, VIEW_H)
  }
}

// ---------- Zeichenhilfen ----------

function drawImg(ctx: CanvasRenderingContext2D, name: string, cx: number, cy: number, width: number, bottom = false) {
  const img = image(name)
  if (!img.naturalWidth) return
  const h = (img.naturalHeight / img.naturalWidth) * width
  ctx.drawImage(img, cx - width / 2, bottom ? cy - h : cy - h / 2, width, h)
}

function stoneBlock(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const grad = g.createLinearGradient(x, 0, x + w, 0)
  grad.addColorStop(0, '#d9b97f')
  grad.addColorStop(1, '#a8834f')
  g.fillStyle = grad
  g.strokeStyle = '#6b5130'
  g.lineWidth = 4
  roundRect(g, x, y, w, h, 8)
  g.fill()
  g.stroke()
  g.strokeStyle = 'rgba(107,81,48,0.55)'
  g.lineWidth = 3
  for (let yy = y + 60; yy < y + h - 10; yy += 60) {
    g.beginPath()
    g.moveTo(x + 4, yy)
    g.lineTo(x + w - 4, yy)
    g.stroke()
  }
  g.fillStyle = '#62a339'
  g.beginPath()
  g.ellipse(x + w / 2, y + 4, w / 2 + 6, 12, 0, 0, Math.PI * 2)
  g.fill()
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath()
  g.moveTo(x + r, y)
  g.arcTo(x + w, y, x + w, y + h, r)
  g.arcTo(x + w, y + h, x, y + h, r)
  g.arcTo(x, y + h, x, y, r)
  g.arcTo(x, y, x + w, y, r)
  g.closePath()
}

function drawSpikes(g: CanvasRenderingContext2D, x: number, w: number) {
  // Steinplatte + Metallspitzen in Seitenansicht
  g.fillStyle = '#7a5f3a'
  roundRect(g, x - 6, GROUND - 16, w + 12, 20, 6)
  g.fill()
  const n = 5
  const sw = w / n
  for (let i = 0; i < n; i++) {
    const sx = x + i * sw
    const tip = GROUND - 58 - (i % 2) * 10
    const grad = g.createLinearGradient(sx, 0, sx + sw, 0)
    grad.addColorStop(0, '#f2f5f8')
    grad.addColorStop(0.5, '#a9b4bf')
    grad.addColorStop(1, '#5d6873')
    g.fillStyle = grad
    g.strokeStyle = '#3b434b'
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(sx + 2, GROUND - 12)
    g.lineTo(sx + sw / 2, tip)
    g.lineTo(sx + sw - 2, GROUND - 12)
    g.closePath()
    g.fill()
    g.stroke()
  }
  // Warnstreifen
  g.fillStyle = '#d23b2a'
  g.fillRect(x - 6, GROUND - 8, w + 12, 6)
}

function drawLeaves(g: CanvasRenderingContext2D, x: number, y: number, s: number, flip: boolean) {
  g.save()
  g.translate(x, y)
  g.scale(flip ? -s : s, s)
  const colors = ['#1d4f22', '#25642b', '#2f7a33']
  for (let i = 0; i < 7; i++) {
    g.save()
    g.rotate(-1.25 + i * 0.32)
    g.fillStyle = colors[i % 3]
    g.beginPath()
    g.moveTo(0, 0)
    g.quadraticCurveTo(60, -150, 0, -300 - (i % 3) * 30)
    g.quadraticCurveTo(-60, -150, 0, 0)
    g.fill()
    g.strokeStyle = 'rgba(160,220,120,0.35)'
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(0, -10)
    g.lineTo(0, -280)
    g.stroke()
    g.restore()
  }
  g.restore()
}

/** background: dunstige Dschungelhügel mit Tempel-Silhouetten */
function paintBack(g: CanvasRenderingContext2D, w: number) {
  const rng = mulberry32(42)
  const wrap = (fn: (ox: number) => void) => [-w, 0, w].forEach(fn)
  // Hügelkette
  g.fillStyle = 'rgba(96,150,128,0.85)'
  wrap((ox) => {
    g.beginPath()
    g.moveTo(ox, GROUND + 40)
    for (let x = 0; x <= w; x += 30) {
      const y = 560 + Math.sin((x / w) * Math.PI * 6) * 40 + Math.sin((x / w) * Math.PI * 14) * 18
      g.lineTo(ox + x, y)
    }
    g.lineTo(ox + w, GROUND + 40)
    g.closePath()
    g.fill()
  })
  // Stufentempel
  const temples = [0.12, 0.47, 0.78].map((t) => t * w + rng() * 80)
  for (const tx of temples) {
    wrap((ox) => {
      g.fillStyle = 'rgba(120,160,138,0.95)'
      const steps = 4
      for (let i = 0; i < steps; i++) {
        const sw = 220 - i * 46
        g.fillRect(ox + tx - sw / 2, 540 - (i + 1) * 46, sw, 48)
      }
      g.fillRect(ox + tx - 22, 540 - steps * 46 - 40, 44, 42)
    })
  }
  // Wasserfälle
  for (const fx of [0.3, 0.66].map((t) => t * w)) {
    wrap((ox) => {
      const grad = g.createLinearGradient(0, 470, 0, 700)
      grad.addColorStop(0, 'rgba(255,255,255,0.85)')
      grad.addColorStop(1, 'rgba(200,235,255,0.4)')
      g.fillStyle = grad
      g.fillRect(ox + fx, 470, 34, 240)
    })
  }
  // Baumkronen-Band
  g.fillStyle = 'rgba(70,128,88,0.95)'
  wrap((ox) => {
    for (let x = 0; x < w; x += 70) {
      g.beginPath()
      g.arc(ox + x, 650 + Math.sin(x * 0.05) * 14, 58, 0, Math.PI * 2)
      g.fill()
    }
    g.fillRect(ox, 650, w, GROUND)
  })
  const mist = g.createLinearGradient(0, 560, 0, GROUND)
  mist.addColorStop(0, 'rgba(225,245,240,0)')
  mist.addColorStop(1, 'rgba(225,245,240,0.6)')
  g.fillStyle = mist
  g.fillRect(-w, 560, w * 3, GROUND)
}

/** midground: Ruinen, Säulen, Bögen, Palmen, Ranken */
function paintMid(g: CanvasRenderingContext2D, w: number) {
  const rng = mulberry32(7)
  const items: { kind: 'pillar' | 'arch' | 'palm' | 'wall'; x: number }[] = []
  for (let x = 60; x < w - 60; x += 190 + rng() * 140) {
    const r = rng()
    items.push({ kind: r < 0.3 ? 'pillar' : r < 0.5 ? 'arch' : r < 0.8 ? 'palm' : 'wall', x })
  }
  for (const ox of [-w, 0, w]) {
    for (const it of items) {
      const x = ox + it.x
      if (it.kind === 'pillar') {
        const h = 260 + (it.x % 120)
        stoneBlock(g, x, GROUND + 20 - h, 64, h)
        vines(g, x + 10, GROUND + 20 - h, 3)
      } else if (it.kind === 'arch') {
        stoneBlock(g, x, GROUND - 300, 56, 320)
        stoneBlock(g, x + 170, GROUND - 300, 56, 320)
        g.strokeStyle = '#a8834f'
        g.lineWidth = 46
        g.beginPath()
        g.arc(x + 113, GROUND - 290, 92, Math.PI, 0)
        g.stroke()
        g.strokeStyle = '#6b5130'
        g.lineWidth = 4
        g.beginPath()
        g.arc(x + 113, GROUND - 290, 115, Math.PI, 0)
        g.stroke()
        vines(g, x + 60, GROUND - 380, 4)
      } else if (it.kind === 'wall') {
        stoneBlock(g, x, GROUND - 150, 180, 170)
        stoneBlock(g, x + 30, GROUND - 210, 90, 70)
      } else {
        palm(g, x, GROUND + 20, 0.9 + (it.x % 50) / 120)
      }
    }
  }
  // Dunst nur über den Ruinen: sonst sehen Mauern im Hintergrund wie Hindernisse aus
  g.globalCompositeOperation = 'source-atop'
  g.fillStyle = 'rgba(205,230,222,0.45)'
  g.fillRect(-w, TOP, w * 3, VIEW_H)
  g.globalCompositeOperation = 'source-over'
}

function vines(g: CanvasRenderingContext2D, x: number, y: number, n: number) {
  g.strokeStyle = '#3f8a35'
  g.lineWidth = 6
  g.lineCap = 'round'
  for (let i = 0; i < n; i++) {
    const vx = x + i * 14
    const len = 70 + ((i * 37) % 60)
    g.beginPath()
    g.moveTo(vx, y)
    g.quadraticCurveTo(vx + 12, y + len / 2, vx - 4, y + len)
    g.stroke()
    g.fillStyle = '#5fb043'
    g.beginPath()
    g.ellipse(vx - 4, y + len, 9, 6, 0.5, 0, Math.PI * 2)
    g.fill()
  }
}

function palm(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  g.save()
  g.translate(x, y)
  g.scale(s, s)
  g.strokeStyle = '#7a5532'
  g.lineWidth = 22
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(0, 0)
  g.quadraticCurveTo(30, -180, 10, -360)
  g.stroke()
  g.strokeStyle = 'rgba(60,40,20,0.4)'
  g.lineWidth = 4
  for (let i = 1; i < 9; i++) {
    const t = i / 9
    g.beginPath()
    g.moveTo(-10 + 30 * t * (1 - t) * 2, -360 * t)
    g.lineTo(18 + 30 * t * (1 - t) * 2, -360 * t - 6)
    g.stroke()
  }
  const greens = ['#2f7a33', '#3f9a3a', '#56b345']
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI + (i / 6) * Math.PI
    g.fillStyle = greens[i % 3]
    g.save()
    g.translate(10, -360)
    g.rotate(a + Math.PI / 2)
    g.beginPath()
    g.moveTo(0, 0)
    g.quadraticCurveTo(40, -70, 0, -170)
    g.quadraticCurveTo(-30, -70, 0, 0)
    g.fill()
    g.restore()
  }
  g.restore()
}

/** foreground: Steinblöcke mit Moos – Oberkante = GROUND */
function paintGround(g: CanvasRenderingContext2D, w: number) {
  const rowH = [74, 84, 90, 100]
  let y = GROUND
  for (let row = 0; y < BOTTOM; row++) {
    const h = rowH[row % rowH.length]
    const bw = row === 0 ? 160 : 120
    const off = row % 2 === 0 ? 0 : bw / 2
    for (let x = -off; x < w; x += bw) {
      const shade = row === 0 ? ['#d8b77c', '#b8935c'] : ['#b08a56', '#8d6c40']
      const grad = g.createLinearGradient(0, y, 0, y + h)
      grad.addColorStop(0, shade[0])
      grad.addColorStop(1, shade[1])
      g.fillStyle = grad
      roundRect(g, x + 3, y + 3, bw - 6, h - 6, 10)
      g.fill()
      g.strokeStyle = '#6b5130'
      g.lineWidth = 3
      g.stroke()
      // Risse/Struktur
      g.strokeStyle = 'rgba(107,81,48,0.35)'
      g.lineWidth = 2
      g.beginPath()
      g.moveTo(x + bw * 0.3, y + 12)
      g.lineTo(x + bw * 0.42, y + h * 0.5)
      g.lineTo(x + bw * 0.36, y + h - 14)
      g.stroke()
    }
    y += h
  }
  // nach unten dunkler
  const dark = g.createLinearGradient(0, GROUND + 60, 0, BOTTOM)
  dark.addColorStop(0, 'rgba(30,20,8,0)')
  dark.addColorStop(1, 'rgba(30,20,8,0.55)')
  g.fillStyle = dark
  g.fillRect(0, GROUND, w, BOTTOM - GROUND)
  // Moosband mit Tropfen
  g.fillStyle = '#5c9e35'
  g.beginPath()
  g.moveTo(0, GROUND - 6)
  for (let x = 0; x <= w; x += 40) g.lineTo(x, GROUND - 6 + Math.sin(x * 0.09) * 5)
  g.lineTo(w, GROUND + 14)
  for (let x = w; x >= 0; x -= 32) {
    const drip = (x * 7) % 5 === 0 ? 34 : 10 + Math.sin(x) * 4
    g.lineTo(x, GROUND + drip)
  }
  g.closePath()
  g.fill()
  g.fillStyle = '#7cc04a'
  g.fillRect(0, GROUND - 8, w, 5)
}
