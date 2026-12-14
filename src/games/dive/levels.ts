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
  { name: 'Erster Tauchgang', tip: 'Halte links oder rechts und schwimm an den Felsen vorbei.', goalM: 170, v0: 4.3, v1: 4.8, rows: ['ledge'], rest: 2.1, gap: 5.1, air: 75, mood: 'lagoon' },
  { name: 'Quallenwiese', tip: 'Neu: Quallen! Sie treiben langsam hin und her.', goalM: 190, v0: 4.4, v1: 4.92, rows: ['ledge', 'jelly'], rest: 2.08, gap: 5.06, air: 60, mood: 'lagoon' },
  { name: 'Seeigel-Riff', tip: 'Neu: Seeigel! Sie bewegen sich nicht, sind aber sehr stachelig.', goalM: 210, v0: 4.5, v1: 5.04, rows: ['ledge', 'jelly', 'urchin'], rest: 2.06, gap: 5.02, air: 55, mood: 'lagoon' },
  { name: 'Die Strömung', tip: 'Neu: Strömung! Sie schiebt dich nur zur Seite. Halte einfach dagegen.', goalM: 230, v0: 4.6, v1: 5.16, rows: ['ledge', 'urchin', 'current'], rest: 2.04, gap: 4.98, air: 55, mood: 'reef' },
  { name: 'Tief Luft holen', tip: 'Ab jetzt wird die Luft knapper. Hol dir die Blasen mit O₂!', goalM: 250, v0: 4.7, v1: 5.28, rows: ['ledge', 'jelly', 'urchin', 'current'], rest: 2.02, gap: 4.94, air: 26, mood: 'reef' },
  { name: 'Felsentore', tip: 'Neu: Felsen von beiden Seiten. Schwimm durch die Lücke!', goalM: 270, v0: 4.8, v1: 5.4, rows: ['ledge', 'jelly', 'urchin', 'gate'], rest: 2, gap: 4.9, air: 26, mood: 'reef' },
  { name: 'Quallentanz', tip: 'Neu: Zwei Quallen auf einmal. In der Mitte ist Platz.', goalM: 290, v0: 4.9, v1: 5.52, rows: ['ledge', 'urchin', 'gate', 'swarm'], rest: 1.98, gap: 4.86, air: 25, mood: 'deep' },
  { name: 'Versunkene Stadt', tip: 'Jetzt kommt alles zusammen. Folge den Münzen!', goalM: 310, v0: 5, v1: 5.64, rows: ['ledge', 'jelly', 'urchin', 'current', 'gate', 'swarm'], rest: 1.96, gap: 4.82, air: 25, mood: 'deep' },
  { name: 'Wilde Wasser', tip: 'Viel Strömung! Schau früh, wo die nächste Lücke ist.', goalM: 330, v0: 5.1, v1: 5.76, rows: ['current', 'jelly', 'urchin', 'gate', 'current'], rest: 1.94, gap: 4.78, air: 24, mood: 'deep' },
  { name: 'Leuchtende Tiefe', tip: 'Hier unten leuchtet das ganze Riff.', goalM: 350, v0: 5.2, v1: 5.88, rows: ['jelly', 'urchin', 'current', 'gate', 'swarm'], rest: 1.92, gap: 4.74, air: 24, mood: 'night' },
  { name: 'Der lange Atem', tip: 'Fast geschafft! Nimm jede Blase mit.', goalM: 370, v0: 5.3, v1: 6, rows: ['jelly', 'urchin', 'current', 'gate', 'swarm'], rest: 1.9, gap: 4.7, air: 23, mood: 'night' },
  { name: 'Das Schatztor', tip: 'Das Finale! Hinter dem Tor wartet der große Schatz.', goalM: 400, v0: 5.4, v1: 6.12, rows: ['jelly', 'urchin', 'current', 'gate', 'swarm'], rest: 1.88, gap: 4.66, air: 22, mood: 'night' },
]
