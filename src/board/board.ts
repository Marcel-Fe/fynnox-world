import type { GameId } from '../games/levels.ts'
import type { RegionId } from '../state/types.ts'

export type FieldType =
  | 'start'
  | 'normal'
  | 'treasure'
  | 'crystal'
  | 'event'
  | 'danger'
  | 'trap'
  | 'bonus'
  | 'minigame'
  | 'goal'

export type TrapKind = 'spikes' | 'lava' | 'bridge'
export type MinigameId = GameId

export interface Field {
  index: number
  region: RegionId
  type: FieldType
  trap?: TrapKind
  game?: MinigameId
}

export interface RegionDef {
  id: RegionId
  name: string
  tagline: string
  /** Grundfarben der Kartenzone (unten -> oben) */
  colors: [string, string]
  accent: string
  icon: string
}

/** Reihenfolge = Reiseroute von unten (Start) nach oben (Finale). */
export const REGIONS: RegionDef[] = [
  { id: 'city', name: 'Fynnox City', tagline: 'Das Herz der Abenteuer! Hier beginnt alles.', colors: ['#8fcf6a', '#b9d98a'], accent: '#2a5db0', icon: 'city' },
  { id: 'forest', name: 'Waldreich', tagline: 'Dichte Wälder, verborgene Schätze!', colors: ['#4f9e48', '#2f7a3a'], accent: '#2e7d32', icon: 'forest' },
  { id: 'beach', name: 'Sonnenküste', tagline: 'Sonne, Sand und endloser Spielspaß!', colors: ['#f3dc9a', '#7fd3e8'], accent: '#e09a1a', icon: 'beach' },
  { id: 'bay', name: 'Leuchtturm-Bucht', tagline: 'Klares Wasser, neue Horizonte!', colors: ['#5cc0e6', '#2f8fcf'], accent: '#c62828', icon: 'bay' },
  { id: 'neon', name: 'Neon-Distrikt', tagline: 'Lichter, Games und große Träume!', colors: ['#3b2a7a', '#1f1650'], accent: '#a94bff', icon: 'neon' },
  { id: 'volcano', name: 'Vulkanreich', tagline: 'Heiße Pfade, starker Mut!', colors: ['#6b2e22', '#3a1a16'], accent: '#ff6a1a', icon: 'volcano' },
  { id: 'snow', name: 'Schneegipfel', tagline: 'Eiskalte Höhen, große Herausforderungen!', colors: ['#dbeefa', '#f7fbff'], accent: '#3d8fd6', icon: 'snow' },
]

type Slot = FieldType | `trap:${TrapKind}` | `game:${MinigameId}`

/** Feldfolge je Region; das letzte Feld ist immer das Ziel der Region. */
const PATTERN: Record<RegionId, Slot[]> = {
  city: ['start', 'normal', 'treasure', 'event', 'game:temple', 'crystal', 'danger', 'normal', 'goal'],
  forest: ['normal', 'crystal', 'trap:bridge', 'bonus', 'game:temple', 'treasure', 'event', 'danger', 'goal'],
  beach: ['normal', 'treasure', 'event', 'crystal', 'game:hover', 'danger', 'bonus', 'normal', 'goal'],
  bay: ['normal', 'event', 'trap:bridge', 'crystal', 'game:temple', 'treasure', 'danger', 'bonus', 'goal'],
  neon: ['normal', 'bonus', 'danger', 'crystal', 'game:hover', 'event', 'trap:spikes', 'treasure', 'goal'],
  volcano: ['normal', 'trap:lava', 'crystal', 'event', 'game:temple', 'trap:lava', 'treasure', 'danger', 'goal'],
  snow: ['normal', 'crystal', 'trap:spikes', 'event', 'game:hover', 'treasure', 'danger', 'bonus', 'goal'],
}

function toField(slot: Slot, index: number, region: RegionId): Field {
  if (slot.startsWith('trap:')) return { index, region, type: 'trap', trap: slot.slice(5) as TrapKind }
  if (slot.startsWith('game:')) return { index, region, type: 'minigame', game: slot.slice(5) as MinigameId }
  return { index, region, type: slot as FieldType }
}

export const FIELDS: Field[] = []
for (const r of REGIONS) {
  for (const slot of PATTERN[r.id]) FIELDS.push(toField(slot, FIELDS.length, r.id))
}

export function regionFields(id: RegionId): Field[] {
  return FIELDS.filter((f) => f.region === id)
}

export function regionIndex(id: RegionId): number {
  return REGIONS.findIndex((r) => r.id === id)
}

export const LAST_FIELD = FIELDS.length - 1

/**
 * Felder, die Fynnox bei einem Wurf betritt. Ein Zielfeld stoppt den Zug
 * (Region muss abgeschlossen werden), das Brettende ebenso.
 */
export function movePath(from: number, steps: number): number[] {
  const path: number[] = []
  let pos = from
  for (let i = 0; i < steps; i++) {
    if (pos >= LAST_FIELD) break
    pos += 1
    path.push(pos)
    if (FIELDS[pos].type === 'goal') break
  }
  return path
}

/** Rückwärts (Falle/Ereignis) – nie über den Anfang der aktuellen Region hinaus. */
export function moveBack(from: number, steps: number): number {
  const region = FIELDS[from].region
  const first = regionFields(region)[0].index
  return Math.max(first, from - steps)
}

/** Vorwärts durch ein Ereignis – stoppt wie beim Würfeln an einem Zielfeld. */
export function moveForward(from: number, steps: number): number {
  const path = movePath(from, steps)
  return path.length ? path[path.length - 1] : from
}

export const FIELD_LABEL: Record<FieldType, string> = {
  start: 'Start',
  normal: 'Pfad',
  treasure: 'Schatz',
  crystal: 'Kristall',
  event: 'Ereignis',
  danger: 'Gefahr',
  trap: 'Falle',
  bonus: 'Bonus',
  minigame: 'Abenteuer',
  goal: 'Ziel',
}
