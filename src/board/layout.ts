import { FIELDS, REGIONS, regionFields } from './board.ts'

/** Kartenmaße in Design-Einheiten (Breite 400). Start unten, Finale oben. */
export const MAP_W = 400
export const BAND_H = 640
export const TOP_PAD = 180
export const BOTTOM_PAD = 300
export const MAP_H = TOP_PAD + BAND_H * REGIONS.length + BOTTOM_PAD

export interface Pt {
  x: number
  y: number
}

/** Unterkante (y) der Zone einer Region (Index 0 = unterste). */
export function bandBottom(regionIdx: number): number {
  return MAP_H - BOTTOM_PAD - regionIdx * BAND_H
}

export function fieldPos(index: number): Pt {
  const f = FIELDS[index]
  const rIdx = REGIONS.findIndex((r) => r.id === f.region)
  const list = regionFields(f.region)
  const k = list.findIndex((x) => x.index === index)
  const t = (k + 0.5) / list.length
  return {
    x: MAP_W / 2 + Math.sin(index * 0.78 + 0.4) * 118,
    y: bandBottom(rIdx) - t * BAND_H,
  }
}

export const FIELD_POS: Pt[] = FIELDS.map((f) => fieldPos(f.index))

/** Weicher Pfad (Catmull-Rom → kubische Bézier-Kurven) durch alle Feldpunkte. */
export function pathD(points: Pt[]): string {
  if (points.length < 2) return ''
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] ?? p2
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 }
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 }
    d += ` C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)}, ${c2.x.toFixed(1)} ${c2.y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
  }
  return d
}
