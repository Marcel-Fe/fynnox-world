import { art } from '../assets.ts'

export function Stars({ n, big = false }: { n: number; big?: boolean }) {
  return (
    <div className={`stars ${big ? 'big' : ''}`} role="img" aria-label={`${n} von 3 Sternen`}>
      {[1, 2, 3].map((i) => (
        <img key={i} src={art('ui/star')} alt="" className={i <= n ? 'on' : ''} style={{ animationDelay: `${i * 160}ms` }} />
      ))}
    </div>
  )
}
