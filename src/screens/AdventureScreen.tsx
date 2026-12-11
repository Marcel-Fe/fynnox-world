import { art } from '../assets.ts'
import { sfx } from '../audio/sfx.ts'
import { REGIONS } from '../board/board.ts'
import { useGame } from '../state/store.ts'
import { TopBar } from '../ui/TopBar.tsx'
import { Icon, ProgressBar, WoodSign } from '../ui/ui.tsx'

const GAMES = [
  { id: 'temple', name: 'Tempel-Flucht', text: 'Rennen, springen, Fallen ausweichen!', img: 'parallax/temple_mid', ready: true },
  { id: 'hover', name: 'Hoverboard-Rush', text: 'Wechsle Spuren, sammle Boosts!', img: 'regions/neon', ready: false },
  { id: 'dive', name: 'Tauchen', text: 'Schätze finden, Quallen ausweichen!', img: 'regions/bay', ready: false },
  { id: 'cave', name: 'Kristallhöhle', text: 'Kristalle sammeln, Fallen meiden!', img: 'regions/volcano', ready: false },
] as const

export function AdventureScreen({ onPlay }: { onPlay: (game: 'temple') => void }) {
  const progress = useGame((s) => s.regionProgress)
  const stats = useGame((s) => s.stats)
  const collection = useGame((s) => s.collection)
  const done = REGIONS.filter((r) => progress[r.id].completed).length

  return (
    <div className="page">
      <TopBar />
      <div className="page-scroll">
        <div className="page-head">
          <img src={art('fynnox/idle_34')} alt="" className="page-fox" />
          <div>
            <WoodSign>Abenteuer</WoodSign>
            <p>Kurze Spiele, große Belohnungen! Jedes geschaffte Abenteuer schenkt +1 Energie.</p>
          </div>
        </div>

        <div className="game-grid">
          {GAMES.map((g) => (
            <button
              key={g.id}
              className={`game-card ${g.ready ? '' : 'locked'}`}
              disabled={!g.ready}
              onClick={() => {
                sfx.tap()
                if (g.id === 'temple') onPlay('temple')
              }}
            >
              <img src={art(g.img)} alt="" />
              <div className="game-card-body">
                <b>{g.name}</b>
                <small>{g.text}</small>
                {g.ready ? (
                  <span className="game-card-best">Rekord: {stats.templeBest} m</span>
                ) : (
                  <span className="soon">kommt bald</span>
                )}
              </div>
            </button>
          ))}
        </div>

        <section className="card">
          <h3>Dein Abenteuer-Fortschritt</h3>
          <div className="progress-row">
            <ProgressBar value={done / REGIONS.length} />
            <b>{done}/{REGIONS.length} Regionen</b>
          </div>
        </section>

        <section className="card">
          <h3>Gesammelt</h3>
          <div className="stat-row">
            <div><Icon name="ui/trophy" size={44} /><b>{collection.worldTokens}</b><small>Welt-Token</small></div>
            <div><Icon name="ui/map" size={44} /><b>{collection.mapPieces}</b><small>Kartenstücke</small></div>
            <div><Icon name="ui/chest" size={44} /><b>{collection.chestsOpened}</b><small>Truhen</small></div>
            <div><Icon name="ui/star" size={44} /><b>{collection.badges.length}</b><small>Abzeichen</small></div>
          </div>
        </section>
      </div>
    </div>
  )
}
