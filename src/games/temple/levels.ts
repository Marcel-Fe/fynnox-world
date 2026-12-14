import type { HazardKind } from './sim.ts'

export interface TempleLevel {
  name: string
  /** ein Satz vor dem Start: was ist hier neu? */
  tip: string
  goalM: number
  /** Tempo am Start und am Ziel (Einheiten pro Sekunde) */
  v0: number
  v1: number
  kinds: HazardKind[]
  /** Zeit zwischen zwei Stellen in Sekunden (Minimum) – kleiner = dichter */
  rest: number
  mood: 'day' | 'gold' | 'dusk' | 'night'
}

const ALL: HazardKind[] = ['spikes', 'crate', 'barrier', 'gap']

/** Jedes frühe Level bringt genau eine neue Sache, danach steigen Tempo und Dichte sanft. */
export const TEMPLE_LEVELS: TempleLevel[] = [
  { name: 'Erste Schritte', tip: 'Tippe auf SPRINGEN, kurz bevor die Stacheln kommen.', goalM: 180, v0: 370, v1: 390, kinds: ['spikes'], rest: 1.35, mood: 'day' },
  { name: 'Kistenweg', tip: 'Neu: Kisten! Auch über sie springst du einfach drüber.', goalM: 210, v0: 380, v1: 405, kinds: ['spikes', 'crate'], rest: 1.45, mood: 'day' },
  { name: 'Unten durch', tip: 'Neu: Schranken! Halte RUTSCHEN gedrückt, bis du durch bist.', goalM: 230, v0: 385, v1: 415, kinds: ['spikes', 'barrier'], rest: 1.4, mood: 'day' },
  { name: 'Bunt gemischt', tip: 'Springen oder rutschen? Schau, was als Nächstes kommt.', goalM: 250, v0: 395, v1: 430, kinds: ['spikes', 'crate', 'barrier'], rest: 1.3, mood: 'gold' },
  { name: 'Der Abgrund', tip: 'Neu: Lücken im Boden! Spring kurz vor der Kante ab.', goalM: 270, v0: 400, v1: 440, kinds: ['spikes', 'gap'], rest: 1.3, mood: 'gold' },
  { name: 'Alte Ruinen', tip: 'Jetzt kommt alles zusammen. Du kannst das!', goalM: 290, v0: 410, v1: 460, kinds: ALL, rest: 1.22, mood: 'gold' },
  { name: 'Wasserfallweg', tip: 'Es wird ein bisschen schneller.', goalM: 310, v0: 420, v1: 480, kinds: ALL, rest: 1.17, mood: 'dusk' },
  { name: 'Rankenpfad', tip: 'Die Hindernisse stehen etwas dichter.', goalM: 330, v0: 430, v1: 500, kinds: ALL, rest: 1.12, mood: 'dusk' },
  { name: 'Felsenschlucht', tip: 'Ruhig bleiben und nach vorne schauen.', goalM: 350, v0: 445, v1: 520, kinds: ALL, rest: 1.08, mood: 'dusk' },
  { name: 'Mondtempel', tip: 'Nachts sieht alles anders aus – die Fallen sind dieselben.', goalM: 370, v0: 460, v1: 530, kinds: ALL, rest: 1.04, mood: 'night' },
  { name: 'Sternenbrücke', tip: 'Fast geschafft! Nur noch zwei Level.', goalM: 390, v0: 470, v1: 545, kinds: ALL, rest: 0.97, mood: 'night' },
  { name: 'Das große Tor', tip: 'Das Finale! Hinter dem Tor wartet der Tempelschatz.', goalM: 420, v0: 480, v1: 565, kinds: ALL, rest: 0.9, mood: 'night' },
]
