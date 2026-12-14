/**
 * Was auf einer Reihe steht (es bleibt immer eine Lücke frei):
 * ledge = Felsvorsprung von einer Seite · jelly = Qualle treibt hin und her · urchin = Seeigel ·
 * current = Strömung, danach ein Felsvorsprung · gate = Felsen von beiden Seiten ·
 * swarm = zwei Quallen, die Lücke liegt dazwischen
 */
export type RowKind = 'ledge' | 'jelly' | 'urchin' | 'current' | 'gate' | 'swarm'

export interface DiveLevel {
  name: string
  tip: string
  goalM: number
  /** Tempo am Start und am Ziel in Metern pro Sekunde */
  v0: number
  v1: number
  rows: RowKind[]
  /** Zeit zwischen zwei Reihen in Sekunden (Minimum) */
  rest: number
  /** Breite der freien Lücke in Metern (die Spielfläche ist 10 m breit) */
  gap: number
  /** So viele Sekunden reicht ein voller Luftvorrat */
  air: number
  mood: 'lagoon' | 'reef' | 'deep' | 'night'
}

export const DIVE_LEVELS: DiveLevel[] = [
  { name: 'Erster Tauchgang', tip: 'Halte links oder rechts und schwimm an den Felsen vorbei.', goalM: 170, v0: 4.4, v1: 5, rows: ['ledge'], rest: 2.0, gap: 5.0, air: 75, mood: 'lagoon' },
  { name: 'Quallenwiese', tip: 'Neu: Quallen! Sie treiben langsam hin und her.', goalM: 190, v0: 4.6, v1: 5.2, rows: ['ledge', 'jelly'], rest: 1.95, gap: 4.9, air: 60, mood: 'lagoon' },
  { name: 'Seeigel-Riff', tip: 'Neu: Seeigel! Sie bewegen sich nicht, sind aber sehr stachelig.', goalM: 210, v0: 4.7, v1: 5.4, rows: ['ledge', 'jelly', 'urchin'], rest: 1.9, gap: 4.9, air: 55, mood: 'lagoon' },
  { name: 'Die Strömung', tip: 'Neu: Strömung! Sie schiebt dich nur zur Seite. Halte einfach dagegen.', goalM: 230, v0: 4.8, v1: 5.5, rows: ['ledge', 'urchin', 'current'], rest: 1.9, gap: 4.9, air: 55, mood: 'reef' },
  { name: 'Tief Luft holen', tip: 'Ab jetzt wird die Luft knapper. Hol dir die Blasen mit O₂!', goalM: 250, v0: 4.9, v1: 5.7, rows: ['ledge', 'jelly', 'urchin', 'current'], rest: 1.85, gap: 4.8, air: 26, mood: 'reef' },
  { name: 'Felsentore', tip: 'Neu: Felsen von beiden Seiten. Schwimm durch die Lücke!', goalM: 270, v0: 5, v1: 5.9, rows: ['ledge', 'jelly', 'urchin', 'gate'], rest: 1.85, gap: 4.8, air: 26, mood: 'reef' },
  { name: 'Quallentanz', tip: 'Neu: Zwei Quallen auf einmal. In der Mitte ist Platz.', goalM: 290, v0: 5.1, v1: 6, rows: ['ledge', 'urchin', 'gate', 'swarm'], rest: 1.8, gap: 4.7, air: 25, mood: 'deep' },
  { name: 'Versunkene Stadt', tip: 'Jetzt kommt alles zusammen. Folge den Münzen!', goalM: 310, v0: 5.2, v1: 6.2, rows: ['ledge', 'jelly', 'urchin', 'current', 'gate', 'swarm'], rest: 1.8, gap: 4.7, air: 25, mood: 'deep' },
  { name: 'Wilde Wasser', tip: 'Viel Strömung! Schau früh, wo die nächste Lücke ist.', goalM: 330, v0: 5.4, v1: 6.4, rows: ['current', 'jelly', 'urchin', 'gate', 'current'], rest: 1.75, gap: 4.6, air: 24, mood: 'deep' },
  { name: 'Leuchtende Tiefe', tip: 'Hier unten leuchtet das ganze Riff.', goalM: 350, v0: 5.5, v1: 6.6, rows: ['jelly', 'urchin', 'current', 'gate', 'swarm'], rest: 1.7, gap: 4.6, air: 24, mood: 'night' },
  { name: 'Der lange Atem', tip: 'Fast geschafft! Nimm jede Blase mit.', goalM: 370, v0: 5.7, v1: 6.8, rows: ['jelly', 'urchin', 'current', 'gate', 'swarm'], rest: 1.65, gap: 4.5, air: 23, mood: 'night' },
  { name: 'Das Schatztor', tip: 'Das Finale! Hinter dem Tor wartet der große Schatz.', goalM: 400, v0: 5.9, v1: 7.1, rows: ['jelly', 'urchin', 'current', 'gate', 'swarm'], rest: 1.6, gap: 4.4, air: 22, mood: 'night' },
]
