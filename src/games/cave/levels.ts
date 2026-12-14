/**
 * Was für eine Etage als Nächstes kommt:
 * rock = fester Fels · stone = schmaler, fester Stein · plank = brüchiges Brett · planks = zwei Bretter nacheinander ·
 * block = breiter Fels, über dem ein Stachelblock pendelt · fall = breiter Fels, auf den an einer Stelle Felsen stürzen
 */
export type StoreyKind = 'rock' | 'stone' | 'plank' | 'planks' | 'block' | 'fall'

export interface CaveLevel {
  name: string
  tip: string
  /** Höhe des Ausgangs in Metern */
  goalM: number
  storeys: StoreyKind[]
  /** Höhe von Etage zu Etage in Metern */
  step: [number, number]
  /** Waagerechte Lücke zwischen zwei Etagen; negativ = sie überlappen sich */
  gap: [number, number]
  /** Breite der Felsen (die Höhle ist 10 m breit) */
  width: [number, number]
  /** So viele Sekunden hält ein Brett, auf dem Fynnox steht */
  plank: number
  /** Sekunden für einmal Hin- und Herpendeln */
  swing: number
  /** So viele Sekunden vor dem Felssturz steht das Warnschild */
  warn: number
  mood: 'mine' | 'crystal' | 'falls' | 'glow'
}

export const CAVE_LEVELS: CaveLevel[] = [
  { name: 'Erster Aufstieg', tip: 'Lauf mit den Pfeilen und spring von Fels zu Fels nach oben. Du hast Zeit!', goalM: 42, storeys: ['rock'], step: [2.5, 2.9], gap: [-1, 0.5], width: [4, 4.8], plank: 1.9, swing: 4.6, warn: 1.5, mood: 'mine' },
  { name: 'Morsche Bretter', tip: 'Neu: Bretter! Sie wackeln und brechen, kommen aber immer wieder.', goalM: 47, storeys: ['rock', 'plank'], step: [2.5, 2.9], gap: [-0.8, 0.7], width: [3.9, 4.7], plank: 1.9, swing: 4.6, warn: 1.5, mood: 'mine' },
  { name: 'Der Stachelblock', tip: 'Neu: Stachelblöcke! Schau, wie sie pendeln, und spring, wenn Platz ist.', goalM: 52, storeys: ['rock', 'plank', 'block'], step: [2.6, 2.9], gap: [-0.6, 0.8], width: [3.8, 4.6], plank: 1.8, swing: 4.6, warn: 1.5, mood: 'mine' },
  { name: 'Steinschlag', tip: 'Neu: Felsen fallen! Wo das Warnschild blinkt, kurz wegbleiben.', goalM: 57, storeys: ['rock', 'plank', 'fall'], step: [2.6, 3], gap: [-0.5, 0.9], width: [3.8, 4.5], plank: 1.8, swing: 4.5, warn: 1.5, mood: 'falls' },
  { name: 'Laternenschacht', tip: 'Bretter, Blöcke und Felsen. Bleib ruhig stehen und schau erst.', goalM: 62, storeys: ['rock', 'plank', 'block', 'fall'], step: [2.6, 3], gap: [-0.4, 1], width: [3.7, 4.4], plank: 1.75, swing: 4.4, warn: 1.45, mood: 'falls' },
  { name: 'Schmale Steine', tip: 'Neu: kleine Steine. In der Luft kannst du noch lenken!', goalM: 67, storeys: ['rock', 'stone', 'plank', 'block'], step: [2.6, 3], gap: [-0.2, 1.1], width: [3.6, 4.3], plank: 1.7, swing: 4.3, warn: 1.4, mood: 'falls' },
  { name: 'Bretterweg', tip: 'Neu: zwei Bretter nacheinander. Nicht stehen bleiben!', goalM: 72, storeys: ['rock', 'stone', 'planks', 'fall'], step: [2.7, 3.1], gap: [0, 1.2], width: [3.5, 4.2], plank: 1.65, swing: 4.2, warn: 1.35, mood: 'crystal' },
  { name: 'Am Wasserfall', tip: 'Jetzt kommt alles zusammen. Folge den Münzen!', goalM: 77, storeys: ['rock', 'stone', 'plank', 'planks', 'block', 'fall'], step: [2.7, 3.1], gap: [0.1, 1.3], width: [3.4, 4.1], plank: 1.6, swing: 4.1, warn: 1.3, mood: 'crystal' },
  { name: 'Felsgewitter', tip: 'Hier rumpelt es! Achte auf die Warnschilder.', goalM: 82, storeys: ['stone', 'fall', 'plank', 'fall', 'block'], step: [2.7, 3.1], gap: [0.2, 1.4], width: [3.3, 4], plank: 1.55, swing: 4, warn: 1.25, mood: 'crystal' },
  { name: 'Kristalldom', tip: 'So viele Kristalle! Das Ziel ist auch ohne sie offen.', goalM: 87, storeys: ['stone', 'planks', 'block', 'fall', 'block'], step: [2.8, 3.2], gap: [0.3, 1.5], width: [3.2, 3.9], plank: 1.5, swing: 3.9, warn: 1.2, mood: 'glow' },
  { name: 'Der tiefe Schacht', tip: 'Fast oben! Ein Sprung nach dem anderen.', goalM: 92, storeys: ['stone', 'plank', 'planks', 'block', 'fall'], step: [2.8, 3.2], gap: [0.4, 1.6], width: [3.1, 3.8], plank: 1.45, swing: 3.8, warn: 1.15, mood: 'glow' },
  { name: 'Hinauf ans Licht', tip: 'Das Finale! Ganz oben scheint die Sonne.', goalM: 98, storeys: ['stone', 'planks', 'block', 'fall', 'fall', 'block'], step: [2.8, 3.3], gap: [0.5, 1.7], width: [3, 3.7], plank: 1.4, swing: 3.7, warn: 1.1, mood: 'glow' },
]
