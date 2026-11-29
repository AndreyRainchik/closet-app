import { Link } from 'react-router'
import { ButtonLink, Empty, ErrorText } from '../../components/ui'
import { useItemImages } from '../../lib/photos'
import { useItems } from '../closet/api'
import { outfitItemIds, useOutfits } from './api'
import { OutfitThumbs } from './OutfitThumbs'
import { OutfitsTabs } from './OutfitsTabs'

export function OutfitsPage() {
  const outfits = useOutfits()
  const items = useItems()
  const images = useItemImages(items.data ?? [])
  const list = outfits.data ?? []

  return (
    <section className="mx-auto max-w-2xl px-4 py-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Outfits</h1>
        <ButtonLink to="/outfits/new" className="px-3 py-2 text-sm">
          + New
        </ButtonLink>
      </div>
      <div className="mt-4">
        <OutfitsTabs />
      </div>
      <ErrorText error={outfits.error} />
      {outfits.isPending ? null : list.length === 0 ? (
        <div className="mt-4">
          <Empty>No outfits yet. Build one from your closet.</Empty>
        </div>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
          {list.map((o) => (
            <li key={o.id}>
              <Link to={`/outfits/${o.id}`} className="block rounded-2xl bg-white p-2 shadow-sm">
                <OutfitThumbs srcs={outfitItemIds(o).map((id) => images[id])} />
                <p className="mt-2 truncate text-sm font-medium">{o.name ?? 'Untitled'}</p>
                {o.occasion && <p className="truncate text-xs text-stone-500">{o.occasion}</p>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
