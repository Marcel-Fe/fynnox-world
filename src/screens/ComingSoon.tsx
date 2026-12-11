import { art } from '../assets.ts'
import { TopBar } from '../ui/TopBar.tsx'
import { Button, WoodSign } from '../ui/ui.tsx'

const TEXT: Record<string, { title: string; icon: string; text: string }> = {
  karts: { title: 'Karts', icon: 'ui/tab_karts', text: 'Hier baust du bald eigene Karts für Rennen durch die Regionen.' },
  characters: { title: 'Charaktere', icon: 'ui/tab_characters', text: 'Bald: Fynnox verbessern (Abenteuer, Tempo, Mut, Geschick), Outfits ausrüsten und neue Freunde freischalten.' },
  shop: { title: 'Shop', icon: 'ui/tab_shop', text: 'Bald tauschst du hier Münzen und Kristalle gegen Outfits und Truhen – nur mit Spielwährung.' },
  collection: { title: 'Sammlung', icon: 'ui/chest', text: 'Bald siehst du hier alle Truhen, Kartenstücke, Statuen und Abzeichen auf einen Blick.' },
}

export function ComingSoon({ id, onBack }: { id: string; onBack: () => void }) {
  const t = TEXT[id]
  return (
    <div className="page">
      <TopBar />
      <div className="page-scroll center">
        <img src={art(t.icon)} alt="" className="soon-icon" />
        <WoodSign>{t.title}</WoodSign>
        <p className="soon-text">{t.text}</p>
        <img src={art('fynnox/idle_front')} alt="" className="soon-fox" />
        <Button onClick={onBack}>Zur Weltkarte</Button>
      </div>
    </div>
  )
}
