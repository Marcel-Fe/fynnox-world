import { art } from '../assets.ts'
import { sfx } from '../audio/sfx.ts'

export type Tab = 'home' | 'world' | 'karts' | 'characters' | 'shop' | 'adventure' | 'collection'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'world', label: 'Welt', icon: 'ui/tab_world' },
  { id: 'karts', label: 'Karts', icon: 'ui/tab_karts' },
  { id: 'characters', label: 'Charaktere', icon: 'ui/tab_characters' },
  { id: 'shop', label: 'Shop', icon: 'ui/tab_shop' },
  { id: 'adventure', label: 'Abenteuer', icon: 'ui/tab_adventure' },
]

export function TabBar({ tab, go }: { tab: Tab; go: (t: Tab) => void }) {
  return (
    <nav className="tabbar">
      {TABS.map((t) => (
        <button
          key={t.id}
          className={`tab ${tab === t.id ? 'active' : ''}`}
          onClick={() => {
            sfx.tap()
            go(t.id)
          }}
        >
          <img src={art(t.icon)} alt="" draggable={false} />
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  )
}
