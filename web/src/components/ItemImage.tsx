type Props = { src: string | undefined; alt: string; className?: string }

/** Item photo on a neutral tile; cutouts are contained so the whole item shows. */
export function ItemImage({ src, alt, className = '' }: Props) {
  return (
    <div className={`overflow-hidden rounded-xl bg-stone-100 ${className}`}>
      {src ? (
        <img src={src} alt={alt} loading="lazy" className="h-full w-full object-contain p-1.5" />
      ) : (
        <div className="h-full w-full animate-pulse bg-stone-200" />
      )}
    </div>
  )
}
