import { useEffect, useRef } from 'react'
import { art } from '../assets.ts'
import { sfx } from '../audio/sfx.ts'
import { useGame } from '../state/store.ts'
import { Button, WoodSign } from '../ui/ui.tsx'
import { GAME_INFO } from './info.ts'
import { LEVEL_COUNT, nextLevel, totalStars, type GameId } from './levels.ts'
import { Stars } from './Stars.tsx'

export function LevelSelect({ game, onPlay, onBack }: { game: GameId; onPlay: (level: number) => void; onBack: () => void }) {
  const progress = useGame((s) => s.games[game])
  const info = GAME_INFO[game]
  const next = nextLevel(progress)
  const nextRef = useRef<HTMLButtonElement>(null)

  // Klammern nötig: Neue Browser geben hier ein Promise zurück, das React sonst als Aufräumfunktion aufruft
  useEffect(() => {
    void nextRef.current?.scrollIntoView({ block: 'center' })
  }, [])

  return (
    <div className="levels" style={{ backgroundImage: `url(${art(info.img)})` }}>
      <header className="levels-head">
        <button
          className="levels-back"
          onClick={() => {
            sfx.tap()
            onBack()
          }}
          aria-label="Zurück"
        >
          <img src={art('ui/btn_back')} alt="" />
        </button>
        <WoodSign small>{info.name}</WoodSign>
        <div className="levels-total"><img src={art('ui/star')} alt="Sterne" />{totalStars(progress)}/{LEVEL_COUNT * 3}</div>
      </header>
      <div className="levels-grid">
        {info.levels.map((l, i) => {
          const no = i + 1
          const open = no <= progress.unlocked
          return (
            <button
              key={no}
              ref={no === next ? nextRef : undefined}
              className={`level-tile ${open ? '' : 'locked'} ${no === next ? 'next' : ''}`}
              disabled={!open}
              aria-label={open ? `Level ${no}: ${l.name}` : `Level ${no}, noch gesperrt`}
              onClick={() => {
                sfx.tap()
                onPlay(no)
              }}
            >
              <b>{open ? no : '🔒'}</b>
              <small>{l.name}</small>
              <Stars n={progress.stars[i]} />
            </button>
          )
        })}
      </div>
      <div className="levels-foot">
        <Button big onClick={() => onPlay(next)}>Level {next} spielen</Button>
      </div>
    </div>
  )
}
