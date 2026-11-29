import { ItemImage } from '../../components/ItemImage'

/** Up to four item images in a 2×2 grid. */
export function OutfitThumbs({ srcs, className = '' }: { srcs: (string | undefined)[]; className?: string }) {
  const four = srcs.slice(0, 4)
  return (
    <div className={`grid grid-cols-2 gap-1 ${className}`}>
      {four.map((src, i) => (
        <ItemImage key={i} src={src} alt="" className="aspect-square" />
      ))}
      {Array.from({ length: Math.max(0, 4 - four.length) }, (_, i) => (
        <div key={`pad-${i}`} className="aspect-square rounded-xl bg-stone-100" />
      ))}
    </div>
  )
}
