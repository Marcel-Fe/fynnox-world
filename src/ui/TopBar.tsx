import { useEffect, useState } from 'react'
import { art } from '../assets.ts'
import { ENERGY_MAX, msUntilNextEnergy, xpForLevel } from '../state/logic.ts'
import { useGame } from '../state/store.ts'
import { Pill, ProgressBar } from './ui.tsx'

const fmtNum = (n: number) => n.toLocaleString('de-DE')

export function TopBar() {
  const level = useGame((s) => s.playerLevel)
  const xp = useGame((s) => s.xp)
  const coins = useGame((s) => s.coins)
  const crystals = useGame((s) => s.crystals)
  const energy = useGame((s) => s.energy)
  const [, force] = useState(0)

  // Uhr für die nächste Energie sichtbar halten
  useEffect(() => {
    if (energy >= ENERGY_MAX) return
    const t = setInterval(() => force((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [energy])

  const next = msUntilNextEnergy(useGame.getState(), Date.now())
  const s = Math.ceil(next / 1000)

  return (
    <header className="topbar">
      <div className="avatar">
        <img src={art('ui/tab_characters')} alt="" />
        <div className="avatar-info">
          <b>Lv. {level}</b>
          <ProgressBar value={xp / xpForLevel(level)} color="gold" />
        </div>
      </div>
      <Pill icon="ui/coin" value={fmtNum(coins)} />
      <Pill icon="ui/crystal" value={fmtNum(crystals)} />
      <Pill
        icon="ui/energy"
        value={`${energy}/${ENERGY_MAX}`}
        sub={energy < ENERGY_MAX ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : undefined}
      />
    </header>
  )
}
