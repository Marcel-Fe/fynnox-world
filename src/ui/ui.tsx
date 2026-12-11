import type { ReactNode } from 'react'
import { art } from '../assets.ts'
import { sfx } from '../audio/sfx.ts'
import type { Reward } from '../state/types.ts'

export function Icon({ name, size = 28, className = '' }: { name: string; size?: number; className?: string }) {
  return <img src={art(name)} alt="" width={size} height={size} className={`icon ${className}`} draggable={false} />
}

export function Pill({ icon, value, sub, onClick }: { icon: string; value: ReactNode; sub?: ReactNode; onClick?: () => void }) {
  return (
    <div className={`pill ${onClick ? 'pill-btn' : ''}`} onClick={onClick}>
      <Icon name={icon} size={34} className="pill-icon" />
      <span className="pill-value">{value}</span>
      {sub && <span className="pill-sub">{sub}</span>}
    </div>
  )
}

export function WoodSign({ children, small = false }: { children: ReactNode; small?: boolean }) {
  return (
    <div className={`wood-sign ${small ? 'small' : ''}`}>
      <span className="leaf l" />
      <span className="wood-text">{children}</span>
      <span className="leaf r" />
    </div>
  )
}

export function Modal({ children, onClose, wide = false }: { children: ReactNode; onClose?: () => void; wide?: boolean }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className={`modal ${wide ? 'wide' : ''}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        {children}
      </div>
    </div>
  )
}

export function Button({
  children,
  onClick,
  variant = 'green',
  disabled,
  big,
}: {
  children: ReactNode
  onClick?: () => void
  variant?: 'green' | 'blue' | 'wood' | 'ghost' | 'red'
  disabled?: boolean
  big?: boolean
}) {
  return (
    <button
      className={`btn btn-${variant} ${big ? 'btn-big' : ''}`}
      disabled={disabled}
      onClick={() => {
        sfx.tap()
        onClick?.()
      }}
    >
      {children}
    </button>
  )
}

const REWARD_ICON: Record<keyof Reward, { icon: string; label: string }> = {
  coins: { icon: 'ui/coin', label: 'Münzen' },
  crystals: { icon: 'ui/crystal', label: 'Kristalle' },
  xp: { icon: 'ui/star', label: 'XP' },
  energy: { icon: 'ui/energy', label: 'Energie' },
  mapPieces: { icon: 'ui/map', label: 'Kartenstück' },
  worldTokens: { icon: 'ui/trophy', label: 'Welt-Token' },
  chests: { icon: 'ui/chest', label: 'Truhe' },
}

export function RewardList({ reward }: { reward: Reward }) {
  const entries = (Object.keys(REWARD_ICON) as (keyof Reward)[]).filter((k) => (reward[k] ?? 0) !== 0)
  if (!entries.length) return null
  return (
    <div className="reward-list">
      {entries.map((k, i) => (
        <div key={k} className="reward-chip" style={{ animationDelay: `${i * 90}ms` }}>
          <Icon name={REWARD_ICON[k].icon} size={40} />
          <b>{(reward[k] ?? 0) > 0 ? '+' : ''}{reward[k]}</b>
          <small>{REWARD_ICON[k].label}</small>
        </div>
      ))}
    </div>
  )
}

export function ProgressBar({ value, color = 'green' }: { value: number; color?: 'green' | 'gold' | 'purple' }) {
  return (
    <div className={`progress progress-${color}`}>
      <div className="progress-fill" style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%` }} />
    </div>
  )
}
