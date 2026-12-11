import { useEffect, useState } from 'react'
import { art, preload } from './assets.ts'
import { WorldScreen } from './board/WorldScreen.tsx'
import { TempleScreen } from './games/temple/TempleScreen.tsx'
import { AdventureScreen } from './screens/AdventureScreen.tsx'
import { ComingSoon } from './screens/ComingSoon.tsx'
import { HomeScreen } from './screens/HomeScreen.tsx'
import { TabBar, type Tab } from './screens/TabBar.tsx'
import { useGame } from './state/store.ts'
import { Button, Modal } from './ui/ui.tsx'

type Overlay = { kind: 'temple'; origin: 'board' | 'menu' } | null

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

  if (overlay?.kind === 'temple') {
    return (
      <TempleScreen
        origin={overlay.origin}
        onExit={() => {
          setOverlay(null)
          setTab(overlay.origin === 'board' ? 'world' : 'adventure')
        }}
      />
    )
  }

  return (
    <div className="app">
      <main className="screen">
        {tab === 'home' && <HomeScreen go={setTab} openSettings={() => setSettings(true)} />}
        {tab === 'world' && (
          <WorldScreen onPlay={() => setOverlay({ kind: 'temple', origin: 'board' })} onAdventure={() => setTab('adventure')} />
        )}
        {tab === 'adventure' && <AdventureScreen onPlay={() => setOverlay({ kind: 'temple', origin: 'menu' })} />}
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
      <p className="small-note">Dein Spielstand bleibt nur auf diesem Gerät gespeichert. Es werden keine Daten verschickt.</p>
      <div className="modal-actions"><Button onClick={onClose}>Fertig</Button></div>
    </Modal>
  )
}
