/**
 * Was auf einer Reihe steht:
 * one = 1 Kiste · two = 2 Kisten (eine Spur frei) · hurdle = Hürden auf 1–2 Spuren ·
 * squeeze = 2 Kisten, freie Spur mit Hürde (hin UND springen) · laser = alle Spuren, nur springen
 */
export type RowKind = 'one' | 'two' | 'hurdle' | 'squeeze' | 'laser'

export interface HoverLevel {
  name: string
  tip: string
  goalM: number
  /** Tempo am Start und am Ziel in Metern pro Sekunde */
  v0: number
  v1: number
  rows: RowKind[]
  /** Zeit zwischen zwei Reihen in Sekunden (Minimum) */
  rest: number
  mood: 'day' | 'gold' | 'dusk' | 'night'
}

export const HOVER_LEVELS: HoverLevel[] = [
  { name: 'Probefahrt', tip: 'Wische nach links oder rechts und weiche den Kisten aus.', goalM: 320, v0: 13, v1: 14, rows: ['one'], rest: 1.5, mood: 'day' },
  { name: 'Hüpfstrecke', tip: 'Neu: Hürden! Wische nach oben und spring drüber.', goalM: 360, v0: 13.5, v1: 15, rows: ['one', 'hurdle'], rest: 1.45, mood: 'day' },
  { name: 'Palmenallee', tip: 'Manchmal ist nur eine Spur frei. Schau früh nach vorne!', goalM: 400, v0: 14, v1: 16, rows: ['one', 'two', 'hurdle'], rest: 1.4, mood: 'day' },
  { name: 'Laser an!', tip: 'Neu: Laser-Schranken gehen über alle Spuren – immer springen!', goalM: 430, v0: 14.5, v1: 16.5, rows: ['one', 'hurdle', 'laser'], rest: 1.4, mood: 'gold' },
  { name: 'Hochstraße', tip: 'Hol dir den blauen Blitz: Im Boost kann dir nichts passieren.', goalM: 460, v0: 15, v1: 17.5, rows: ['one', 'two', 'hurdle', 'laser'], rest: 1.3, mood: 'gold' },
  { name: 'Skyline', tip: 'Ein bisschen schneller. Du hast den Dreh raus!', goalM: 490, v0: 15.5, v1: 18.5, rows: ['one', 'two', 'hurdle', 'laser'], rest: 1.22, mood: 'gold' },
  { name: 'Engstelle', tip: 'Neu: Erst auf die freie Spur, dann über die Hürde.', goalM: 520, v0: 16, v1: 19, rows: ['two', 'hurdle', 'laser', 'squeeze'], rest: 1.3, mood: 'dusk' },
  { name: 'Abendrennen', tip: 'Die Reihen kommen dichter hintereinander.', goalM: 550, v0: 16.5, v1: 20, rows: ['two', 'hurdle', 'laser', 'squeeze'], rest: 1.15, mood: 'dusk' },
  { name: 'Funkenflug', tip: 'Ruhig bleiben und immer die übernächste Reihe suchen.', goalM: 580, v0: 17, v1: 21, rows: ['two', 'hurdle', 'laser', 'squeeze'], rest: 1.05, mood: 'dusk' },
  { name: 'Neonnacht', tip: 'Jetzt leuchtet die ganze Stadt.', goalM: 610, v0: 17.5, v1: 22, rows: ['two', 'hurdle', 'laser', 'squeeze'], rest: 0.95, mood: 'night' },
  { name: 'Sternenring', tip: 'Fast geschafft! Nur noch zwei Level.', goalM: 640, v0: 18, v1: 23, rows: ['two', 'hurdle', 'laser', 'squeeze'], rest: 0.88, mood: 'night' },
  { name: 'Das Neon-Finale', tip: 'Das Finale! Zeig, was dein Hoverboard kann.', goalM: 700, v0: 19, v1: 25, rows: ['two', 'hurdle', 'laser', 'squeeze'], rest: 0.82, mood: 'night' },
]
