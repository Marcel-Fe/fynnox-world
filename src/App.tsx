import { useEffect, useState } from 'react'
import { art, preload } from './assets.ts'
import { WorldScreen } from './board/WorldScreen.tsx'
import { DiveScreen } from './games/dive/DiveScreen.tsx'
import { HoverScreen } from './games/hover/HoverScreen.tsx'
import { nextLevel, type GameId } from './games/levels.ts'
import { LevelSelect } from './games/LevelSelect.tsx'
import { TempleScreen } from './games/temple/TempleScreen.tsx'
import { AdventureScreen } from './screens/AdventureScreen.tsx'
import { ComingSoon } from './screens/ComingSoon.tsx'
import { HomeScreen } from './screens/HomeScreen.tsx'
import { TabBar, type Tab } from './screens/TabBar.tsx'
import { useGame } from './state/store.ts'
import { Button, Modal } from './ui/ui.tsx'

const GAME_SCREENS = { temple: TempleScreen, hover: HoverScreen, dive: DiveScreen } satisfies Record<GameId, unknown>

type Overlay = { kind: 'levels'; game: GameId } | { kind: 'play'; game: GameId; level: number; origin: 'board' | 'menu' } | null

export default function App() {
  const [loaded, setLoaded] = useState(0)
  const [ready, setReady] = useState(false)
  const [tab, setTab] = useState<Tab>('home')
  const [overlay, setOverlay] = useState<Overlay>(null)
  const [settings, setSettings] = useState(false)

  useEffect(() => {
    void preload(setLoaded).then(() => setTimeout(() => setReady(true), 250))
  }, [])

  if (!ready) {
    return (
      <div className="loading">
        <img src={art('ui/logo')} alt="Fynnox World" className="loading-logo" />
        <img src={art('fynnox/run_1')} alt="" className="loading-fox" />
        <div className="loading-bar"><div style={{ width: `${Math.round(loaded * 100)}%` }} /></div>
        <small>Abenteuer wird gepackt … {Math.round(loaded * 100)}%</small>
      </div>
    )
  }

  if (overlay?.kind === 'levels') {
    const { game } = overlay
    return (
      <LevelSelect
        game={game}
        onPlay={(level) => setOverlay({ kind: 'play', game, level, origin: 'menu' })}
        onBack={() => setOverlay(null)}
      />
    )
  }

  if (overlay?.kind === 'play') {
    const { game, level, origin } = overlay
    const Screen = GAME_SCREENS[game]
    return <Screen level={level} origin={origin} onExit={() => setOverlay(origin === 'board' ? null : { kind: 'levels', game })} />
  }

  return (
    <div className="app">
      <main className="screen">
        {tab === 'home' && <HomeScreen go={setTab} openSettings={() => setSettings(true)} />}
        {tab === 'world' && (
          <WorldScreen
            onPlay={(game) => setOverlay({ kind: 'play', game, level: nextLevel(useGame.getState().games[game]), origin: 'board' })}
            onAdventure={() => setTab('adventure')}
          />
        )}
        {tab === 'adventure' && <AdventureScreen onPlay={(game) => setOverlay({ kind: 'levels', game })} />}
        {(tab === 'karts' || tab === 'characters' || tab === 'shop' || tab === 'collection') && (
          <ComingSoon id={tab} onBack={() => setTab('world')} />
        )}
      </main>
      <TabBar tab={tab} go={setTab} />
      {settings && <SettingsModal onClose={() => setSettings(false)} />}
    </div>
  )
}

function SettingsModal({ onClose }: { onClose: () => void }) {
  const settings = useGame((s) => s.settings)
  const setSetting = useGame((s) => s.setSetting)
  return (
    <Modal onClose={onClose}>
      <h2>Einstellungen</h2>
      <label className="toggle">
        <span>Töne</span>
        <input type="checkbox" checked={settings.sound} onChange={(e) => setSetting('sound', e.target.checked)} />
      </label>
      <label className="toggle">
        <span>Vibration</span>
        <input type="checkbox" checked={settings.haptics} onChange={(e) => setSetting('haptics', e.target.checked)} />
      </label>
      <p className="small-note">Dein Spielstand bleibt auf diesem Gerät. Wir sammeln keine Daten, es gibt keine Werbung. Nur beim Laden und Aktualisieren sieht der Anbieter GitHub (USA) wie bei jeder Webseite die Internetadresse des Geräts.</p>
      <div className="modal-actions"><Button onClick={onClose}>Fertig</Button></div>
    </Modal>
  )
}
