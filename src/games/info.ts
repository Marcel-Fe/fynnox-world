import type { GameId } from './levels.ts'
import { HOVER_LEVELS } from './hover/levels.ts'
import { TEMPLE_LEVELS } from './temple/levels.ts'

export const GAME_INFO: Record<GameId, { name: string; img: string; text: string; intro: string; levels: { name: string; tip: string; goalM: number }[] }> = {
  temple: {
    name: 'Tempel-Flucht',
    img: 'parallax/temple_mid',
    text: 'Rennen, springen, rutschen!',
    intro: 'Ein Felsen rollt auf dich zu! Renne, springe und rutsche bis zum Tempeltor.',
    levels: TEMPLE_LEVELS,
  },
  hover: {
    name: 'Hoverboard-Rush',
    img: 'parallax/hover_back',
    text: 'Spur wechseln, springen, Boost holen!',
    intro: 'Auf dem Hoverboard durch die Neon-Stadt! Wechsle die Spur und spring über Hürden.',
    levels: HOVER_LEVELS,
  },
}
