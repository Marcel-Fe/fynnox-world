import { useState } from 'react'
import { art } from '../assets.ts'
import { sfx } from '../audio/sfx.ts'
import { DAILY_REWARDS, canClaimDaily, nextDailyIndex } from '../state/logic.ts'
import { useGame } from '../state/store.ts'
import type { Reward } from '../state/types.ts'
import { Button, Icon, Modal, RewardList } from '../ui/ui.tsx'
import type { Tab } from './TabBar.tsx'

export function HomeScreen({ go, openSettings }: { go: (t: Tab) => void; openSettings: () => void }) {
  const state = useGame()
  const [daily, setDaily] = useState(false)
  const [claimed, setClaimed] = useState<{ reward: Reward; day: number } | null>(null)
  const canClaim = canClaimDaily(state, Date.now())
  const nextIdx = nextDailyIndex(state)

  const menu: { icon: string; label: string; action: () => void; soon?: boolean }[] = [
    { icon: 'ui/tab_world', label: 'Entdecken', action: () => go('world') },
    { icon: 'ui/tab_adventure', label: 'Spielen', action: () => go('adventure') },
    { icon: 'ui/chest', label: 'Sammlung', action: () => go('collection'), soon: true },
    { icon: 'ui/tab_characters', label: 'Charaktere', action: () => go('characters'), soon: true },
    { icon: 'ui/tab_settings', label: 'Einstellungen', action: openSettings },
  ]

  return (
    <div className="home">
      <div className="home-bg" style={{ backgroundImage: `url(${art('parallax/temple_far')})` }} />
      <div className="home-bg-shade" />
      <img className="home-logo" src={art('ui/logo')} alt="Fynnox World – Roll & Adventure" />
      <p className="home-tagline">Schätze, Rätsel &amp; Fallen warten auf dich! ♡</p>

      <nav className="home-menu">
        {menu.map((m, i) => (
          <button key={m.label} className="wood-btn" style={{ animationDelay: `${i * 70}ms` }} onClick={() => { sfx.tap(); m.action() }}>
            <img src={art(m.icon)} alt="" />
            <span>{m.label}</span>
            {m.soon && <em>bald</em>}
          </button>
        ))}
      </nav>

      <img className="home-fox" src={art('fynnox/pointing')} alt="Fynnox zeigt auf das Abenteuer" />

      {canClaim && (
        <button className="daily-btn" onClick={() => setDaily(true)} aria-label="Tägliche Belohnung">
          <img src={art('ui/gift')} alt="" />
          <span>Geschenk!</span>
        </button>
      )}

      <button className="play-btn" onClick={() => { sfx.tap(); go('world') }} aria-label="Spielen">
        <img src={art('ui/btn_play')} alt="" />
      </button>

      {daily && (
        <Modal onClose={() => setDaily(false)} wide>
          {!claimed ? (
            <>
              <h2>Tägliche Belohnung</h2>
              <p>Jeden Tag ein kleines Geschenk – Pausen sind kein Problem, die Reihe läuft einfach weiter.</p>
              <div className="daily-row">
                {DAILY_REWARDS.map((r, i) => (
                  <div key={i} className={`daily-day ${i < nextIdx ? 'past' : i === nextIdx ? 'today' : ''}`}>
                    <small>Tag {i + 1}</small>
                    <Icon name={r.chests ? 'ui/chest' : r.crystals ? 'ui/crystal' : 'ui/coin'} size={34} />
                    <b>{r.coins ?? r.crystals}</b>
                  </div>
                ))}
              </div>
              <div className="modal-actions">
                <Button big onClick={() => { const c = state.claimDaily(); if (c) { sfx.chest(); setClaimed(c) } }}>Abholen</Button>
              </div>
            </>
          ) : (
            <>
              <img className="outcome-icon pop" src={art('ui/gift')} alt="" />
              <h2>Tag {claimed.day} abgeholt!</h2>
              <RewardList reward={claimed.reward} />
              <div className="modal-actions"><Button big onClick={() => { setDaily(false); setClaimed(null) }}>Danke!</Button></div>
            </>
          )}
        </Modal>
      )}
    </div>
  )
}
