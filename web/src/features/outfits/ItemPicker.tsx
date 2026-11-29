import { useMemo, useState } from 'react'
import { ItemImage } from '../../components/ItemImage'
import { Chip, Empty } from '../../components/ui'
import { useItemImages } from '../../lib/photos'
import type { Item } from '../../lib/supabase'
import { CATEGORIES, CATEGORY_LABELS, type Category } from '../../lib/vocab'

type Props = {
  items: Item[]
  selected: string[]
  onToggle: (item: Item) => void
  /** Restrict to one category and hide the category chips. */
  category?: Category
}

/** Tap-to-select grid of closet items (retired items hidden). */
export function ItemPicker({ items, selected, onToggle, category }: Props) {
  const [cat, setCat] = useState<Category | null>(null)
  const active = category ?? cat
  const shown = useMemo(
    () => items.filter((i) => i.status !== 'retired' && (!active || i.category === active)),
    [items, active],
  )
  const images = useItemImages(shown)

  return (
    <div>
      {!category && (
        <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1">
          <Chip selected={cat === null} onClick={() => setCat(null)}>
            All
          </Chip>
          {CATEGORIES.map((c) => (
            <Chip key={c} selected={cat === c} onClick={() => setCat(cat === c ? null : c)}>
              {CATEGORY_LABELS[c]}
            </Chip>
          ))}
        </div>
      )}
      {shown.length === 0 ? (
        <Empty>No items here yet.</Empty>
      ) : (
        <ul className="grid grid-cols-4 gap-2">
          {shown.map((item) => {
            const on = selected.includes(item.id)
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => onToggle(item)}
                  className={`block w-full rounded-xl ring-offset-2 ${on ? 'ring-2 ring-stone-900' : ''} ${
                    item.status !== 'available' ? 'opacity-50' : ''
                  }`}
                  title={item.name ?? item.subcategory ?? ''}
                >
                  <ItemImage src={images[item.id]} alt={item.name ?? ''} className="aspect-square" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
