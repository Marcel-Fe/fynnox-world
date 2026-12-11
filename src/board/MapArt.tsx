import { memo } from 'react'
import { art } from '../assets.ts'
import { mulberry32 } from '../games/temple/sim.ts'
import type { RegionId } from '../state/types.ts'
import { FIELDS, REGIONS, type Field } from './board.ts'
import { BAND_H, FIELD_POS, MAP_H, MAP_W, bandBottom, pathD, type Pt } from './layout.ts'

interface RegionLook {
  bg: [string, string]
  land: string
  landW: number
  decor: string[]
  scatter: 'tree' | 'pine' | 'palm' | 'house' | 'tower' | 'rock' | 'boat'
  scatter2?: 'tree' | 'pine' | 'palm' | 'house' | 'tower' | 'rock' | 'boat'
}

export const LOOK: Record<RegionId, RegionLook> = {
  city: { bg: ['#86c95e', '#a6d673'], land: '#efe2c0', landW: 120, decor: ['board/city_path', 'board/bridge_stone', 'board/city_path'], scatter: 'house', scatter2: 'tree' },
  forest: { bg: ['#3c8a3b', '#2d7034'], land: '#93c95c', landW: 130, decor: ['board/forest_path', 'board/bridge_wood', 'board/forest_path'], scatter: 'tree', scatter2: 'pine' },
  beach: { bg: ['#55c6e8', '#86dcef'], land: '#f4dd9b', landW: 190, decor: ['board/pier', 'board/bridge_wood', 'board/pier'], scatter: 'palm', scatter2: 'boat' },
  bay: { bg: ['#2f9cd4', '#49b5e3'], land: '#bfe08c', landW: 150, decor: ['board/lighthouse', 'board/pier', 'board/bridge_stone'], scatter: 'rock', scatter2: 'boat' },
  neon: { bg: ['#2a1d66', '#1b1347'], land: '#4a3a9a', landW: 130, decor: ['board/neon_gate', 'board/city_path', 'board/neon_gate'], scatter: 'tower' },
  volcano: { bg: ['#4b2219', '#2b120e'], land: '#715140', landW: 130, decor: ['board/trap_lava', 'board/bridge_broken', 'board/trap_lava'], scatter: 'rock' },
  snow: { bg: ['#c9e3f6', '#eef6fe'], land: '#ffffff', landW: 140, decor: ['board/snow_path', 'board/bridge_wood', 'board/snow_path'], scatter: 'pine' },
}

export const NODE_IMG: Record<Field['type'], string> = {
  start: 'board/node_start',
  normal: 'board/node_normal',
  treasure: 'board/node_chest',
  crystal: 'board/node_crystal',
  event: 'board/node_question',
  danger: 'board/node_event',
  trap: 'board/trap_spikes',
  bonus: 'board/node_bonus',
  minigame: 'board/node_normal',
  goal: 'board/node_goal',
}

export function nodeImage(f: Field): string {
  if (f.type === 'trap') return f.trap === 'lava' ? 'board/trap_lava' : f.trap === 'bridge' ? 'board/bridge_broken' : 'board/trap_spikes'
  return NODE_IMG[f.type]
}

const pct = (v: number, of: number) => `${(v / of) * 100}%`

function distToPath(p: Pt): number {
  let best = Infinity
  for (let i = 0; i < FIELD_POS.length - 1; i++) {
    const a = FIELD_POS[i]
    const b = FIELD_POS[i + 1]
    for (let t = 0; t <= 1; t += 0.25) {
      const x = a.x + (b.x - a.x) * t
      const y = a.y + (b.y - a.y) * t
      best = Math.min(best, Math.hypot(p.x - x, p.y - y))
    }
  }
  return best
}

interface Placed {
  kind: string
  x: number
  y: number
  s: number
}

function decorFor(rIdx: number): { img: string; x: number; y: number; w: number }[] {
  const r = REGIONS[rIdx]
  const look = LOOK[r.id]
  const bottom = bandBottom(rIdx)
  return look.decor.map((img, i) => {
    const y = bottom - BAND_H * (0.2 + i * 0.3)
    const near = FIELD_POS.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a))
    const x = near.x < MAP_W / 2 ? MAP_W - 72 : 72
    return { img, x, y, w: img === 'board/lighthouse' ? 120 : 130 }
  })
}

const DECOR = REGIONS.flatMap((_, i) => decorFor(i))

function scatterFor(rIdx: number): Placed[] {
  const r = REGIONS[rIdx]
  const look = LOOK[r.id]
  const rng = mulberry32(rIdx * 131 + 7)
  const bottom = bandBottom(rIdx)
  const out: Placed[] = []
  for (let n = 0; n < 60 && out.length < 16; n++) {
    const p = { x: 16 + rng() * (MAP_W - 32), y: bottom - 30 - rng() * (BAND_H - 60) }
    if (distToPath(p) < 62) continue
    if (DECOR.some((d) => Math.hypot(d.x - p.x, d.y - p.y) < 80)) continue
    if (out.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < 40)) continue
    const kind = look.scatter2 && rng() < 0.35 ? look.scatter2 : look.scatter
    out.push({ kind, x: p.x, y: p.y, s: 0.8 + rng() * 0.5 })
  }
  return out.sort((a, b) => a.y - b.y)
}

function Scatter({ p }: { p: Placed }) {
  const t = `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${p.s.toFixed(2)})`
  switch (p.kind) {
    case 'tree':
      return (
        <g transform={t}>
          <ellipse cx="0" cy="4" rx="18" ry="6" fill="rgba(0,0,0,0.18)" />
          <rect x="-4" y="-14" width="8" height="18" rx="3" fill="#7a5232" />
          <circle cx="0" cy="-26" r="17" fill="#2f7d32" />
          <circle cx="-9" cy="-20" r="11" fill="#3d9a3c" />
          <circle cx="7" cy="-31" r="10" fill="#56b548" />
        </g>
      )
    case 'pine':
      return (
        <g transform={t}>
          <ellipse cx="0" cy="4" rx="14" ry="5" fill="rgba(0,0,0,0.15)" />
          <rect x="-3" y="-8" width="6" height="12" fill="#6d4a2c" />
          <path d="M0 -50 L16 -22 H-16 Z M0 -38 L19 -6 H-19 Z" fill="#2e6e45" />
          <path d="M0 -50 L8 -36 H-8 Z M0 -38 L9 -25 H-9 Z" fill="#fff" opacity="0.85" />
        </g>
      )
    case 'palm':
      return (
        <g transform={t}>
          <ellipse cx="0" cy="4" rx="16" ry="5" fill="rgba(0,0,0,0.15)" />
          <path d="M0 2 Q6 -20 2 -42" stroke="#8a5f36" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M2 -42 Q-18 -48 -26 -34 M2 -42 Q20 -50 28 -34 M2 -42 Q-6 -60 -18 -58 M2 -42 Q12 -62 22 -56" stroke="#3a9a3a" strokeWidth="7" fill="none" strokeLinecap="round" />
        </g>
      )
    case 'house':
      return (
        <g transform={t}>
          <ellipse cx="0" cy="4" rx="20" ry="6" fill="rgba(0,0,0,0.18)" />
          <rect x="-15" y="-22" width="30" height="26" rx="3" fill="#f3e4c4" stroke="#b49768" strokeWidth="2" />
          <path d="M-19 -20 L0 -38 L19 -20 Z" fill="#d1553a" stroke="#9c3a26" strokeWidth="2" />
          <rect x="-5" y="-12" width="10" height="16" rx="2" fill="#7a5232" />
          <rect x="7" y="-17" width="6" height="6" fill="#7ec8f0" />
        </g>
      )
    case 'tower':
      return (
        <g transform={t}>
          <rect x="-12" y="-62" width="24" height="64" rx="3" fill="#2b2470" stroke="#c86bff" strokeWidth="2" />
          {[-52, -40, -28, -16].map((y) => (
            <g key={y}>
              <rect x="-7" y={y} width="5" height="6" fill="#6ff3ff" />
              <rect x="2" y={y} width="5" height="6" fill={y % 24 === 0 ? '#ff6bd6' : '#6ff3ff'} />
            </g>
          ))}
        </g>
      )
    case 'rock':
      return (
        <g transform={t}>
          <ellipse cx="0" cy="3" rx="18" ry="5" fill="rgba(0,0,0,0.2)" />
          <path d="M-18 2 L-12 -14 L2 -20 L16 -10 L18 2 Z" fill="#7d7468" stroke="#4e463d" strokeWidth="2" />
          <path d="M-12 -14 L2 -20 L4 -8 Z" fill="#a79d8f" />
        </g>
      )
    case 'boat':
      return (
        <g transform={t}>
          <path d="M-18 0 H18 L12 9 H-12 Z" fill="#8a5a32" />
          <path d="M0 -2 V-36 L16 -6 Z" fill="#fff" stroke="#c9d6e6" />
          <path d="M-2 -6 L-14 -6 L-2 -28 Z" fill="#2a5db0" />
        </g>
      )
  }
  return null
}

const SCATTER = REGIONS.map((_, i) => scatterFor(i))

function LavaAndWaves({ id, rIdx }: { id: RegionId; rIdx: number }) {
  const bottom = bandBottom(rIdx)
  const top = bottom - BAND_H
  if (id === 'volcano') {
    return (
      <g filter="url(#glow)">
        <path d={`M 20 ${top + 40} C 120 ${top + 200}, 30 ${top + 380}, 110 ${bottom - 20}`} stroke="#ff7a1a" strokeWidth="12" fill="none" strokeLinecap="round" opacity="0.9" />
        <path d={`M 380 ${top + 80} C 300 ${top + 260}, 390 ${top + 420}, 300 ${bottom - 40}`} stroke="#ffb02a" strokeWidth="9" fill="none" strokeLinecap="round" opacity="0.9" />
      </g>
    )
  }
  if (id === 'beach' || id === 'bay') {
    return (
      <g stroke="rgba(255,255,255,0.55)" strokeWidth="3" fill="none" strokeLinecap="round">
        {Array.from({ length: 10 }, (_, i) => {
          const x = 30 + ((i * 97) % 340)
          const y = top + 40 + ((i * 61) % (BAND_H - 80))
          return <path key={i} className="wave" d={`M ${x} ${y} q 8 -6 16 0 t 16 0`} />
        })}
      </g>
    )
  }
  if (id === 'neon') {
    return (
      <g stroke="rgba(200,107,255,0.25)" strokeWidth="1.5">
        {Array.from({ length: 12 }, (_, i) => (
          <line key={i} x1="0" x2={MAP_W} y1={top + i * (BAND_H / 12)} y2={top + i * (BAND_H / 12)} />
        ))}
        {Array.from({ length: 9 }, (_, i) => (
          <line key={`v${i}`} y1={top} y2={bottom} x1={i * 50} x2={i * 50} />
        ))}
      </g>
    )
  }
  return null
}

const PATH = pathD(FIELD_POS)

/** Statische Kartengrafik – wird nur einmal gezeichnet. */
export const MapTerrain = memo(function MapTerrain() {
  return (
    <svg className="map-svg" viewBox={`0 0 ${MAP_W} ${MAP_H}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        {REGIONS.map((r) => (
          <linearGradient key={r.id} id={`bg-${r.id}`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor={LOOK[r.id].bg[0]} />
            <stop offset="1" stopColor={LOOK[r.id].bg[1]} />
          </linearGradient>
        ))}
        {REGIONS.map((r, i) => (
          <clipPath key={r.id} id={`clip-${r.id}`}>
            <rect x="0" y={bandBottom(i) - BAND_H - (i === REGIONS.length - 1 ? 400 : 0)} width={MAP_W} height={BAND_H + (i === 0 ? 400 : 0) + (i === REGIONS.length - 1 ? 400 : 0)} />
          </clipPath>
        ))}
        <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="1" />
        </linearGradient>
      </defs>

      {REGIONS.map((r, i) => {
        const bottom = bandBottom(i)
        const extraTop = i === REGIONS.length - 1 ? 400 : 0
        const extraBottom = i === 0 ? 400 : 0
        return (
          <g key={r.id}>
            <rect x="0" y={bottom - BAND_H - extraTop} width={MAP_W} height={BAND_H + extraTop + extraBottom} fill={`url(#bg-${r.id})`} />
            <LavaAndWaves id={r.id} rIdx={i} />
          </g>
        )
      })}
      {/* weiche Übergänge zwischen den Zonen */}
      {REGIONS.slice(1).map((r, i) => {
        const y = bandBottom(i + 1)
        return (
          <g key={`t-${r.id}`}>
            <linearGradient id={`tr-${r.id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={LOOK[r.id].bg[0]} stopOpacity="0" />
              <stop offset="0.5" stopColor={LOOK[r.id].bg[0]} stopOpacity="0.9" />
              <stop offset="1" stopColor={LOOK[REGIONS[i].id].bg[1]} stopOpacity="0" />
            </linearGradient>
            <rect x="0" y={y - 70} width={MAP_W} height="140" fill={`url(#tr-${r.id})`} />
          </g>
        )
      })}

      {/* Landband unter dem Pfad, je Region eingefärbt */}
      {REGIONS.map((r) => (
        <g key={`land-${r.id}`} clipPath={`url(#clip-${r.id})`}>
          <path d={PATH} stroke="rgba(0,0,0,0.12)" strokeWidth={LOOK[r.id].landW + 14} fill="none" strokeLinecap="round" />
          <path d={PATH} stroke={LOOK[r.id].land} strokeWidth={LOOK[r.id].landW} fill="none" strokeLinecap="round" />
          {r.id === 'neon' && <path d={PATH} stroke="#c86bff" strokeWidth="3" fill="none" opacity="0.6" transform="translate(0 0)" />}
        </g>
      ))}

      {SCATTER.map((list, i) => (
        <g key={`sc-${i}`}>{list.map((p, j) => <Scatter key={j} p={p} />)}</g>
      ))}

      {/* Weg */}
      <path d={PATH} stroke="#6e4f2c" strokeWidth="24" fill="none" strokeLinecap="round" />
      <path d={PATH} stroke="#d8b679" strokeWidth="17" fill="none" strokeLinecap="round" />
      <path d={PATH} stroke="#f2deb0" strokeWidth="4" strokeDasharray="2 12" fill="none" strokeLinecap="round" />
    </svg>
  )
})

export const MapDecor = memo(function MapDecor() {
  return (
    <>
      {DECOR.map((d, i) => (
        <img
          key={i}
          className="map-decor"
          src={art(d.img)}
          alt=""
          draggable={false}
          style={{ left: pct(d.x, MAP_W), top: pct(d.y, MAP_H), width: pct(d.w, MAP_W) }}
        />
      ))}
    </>
  )
})

export function nodeStyle(i: number, w: number) {
  const p = FIELD_POS[i]
  return { left: pct(p.x, MAP_W), top: pct(p.y, MAP_H), width: pct(w, MAP_W) }
}

export function posStyle(p: Pt, w: number) {
  return { left: pct(p.x, MAP_W), top: pct(p.y, MAP_H), width: pct(w, MAP_W) }
}

export { FIELDS, MAP_H, MAP_W }
