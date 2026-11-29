import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ItemImage } from '../../components/ItemImage'
import { ButtonLink, Chip, Empty, ErrorText, inputClass, Swatch } from '../../components/ui'
import { useItemImages } from '../../lib/photos'
import { CATEGORIES, CATEGORY_LABELS, COLOR_HEX, COLORS, label, SEASONS } from '../../lib/vocab'
import { useDrafts, useItems } from './api'
import { type ClosetFilters, defaultFilters, filterItems, filtersFromParams, filtersToParams } from './filter'
import { ITEM_STATUSES } from './itemSchema'

export function ClosetPage() {
  const items = useItems()
  const drafts = useDrafts()
  // Filters live in the URL so Back from an item restores them. replace: filter changes
  // (including each keystroke in search) don't pile up history entries.
  const [params, setParams] = useSearchParams()
  const filters = useMemo(() => filtersFromParams(params), [params])
  const setFilters = (f: ClosetFilters) => setParams(filtersToParams(f), { replace: true })
  const set = <K extends keyof ClosetFilters>(k: K, v: ClosetFilters[K]) => setFilters({ ...filters, [k]: v })

  const all = useMemo(() => items.data ?? [], [items.data])
  const shown = useMemo(() => filterItems(all, filters), [all, filters])
  const images = useItemImages(shown)
  const toReview = drafts.data?.length ?? 0
  const filtered = JSON.stringify(filters) !== JSON.stringify(defaultFilters)

  return (
    <section className="mx-auto max-w-2xl px-4 py-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Closet</h1>
        <ButtonLink to="/closet/add" className="px-3 py-2 text-sm">
          + Add
        </ButtonLink>
      </div>

      {toReview > 0 && (
        <Link to="/closet/review" className="mt-4 flex items-center justify-between rounded-xl bg-amber-50 px-4 py-3 text-amber-900">
          <span>{toReview} new {toReview === 1 ? 'item' : 'items'} to review</span>
          <span aria-hidden>→</span>
        </Link>
      )}

      <div className="mt-4 flex flex-col gap-3">
        <input
          type="search"
          placeholder="Search name, type, brand, material…"
          className={inputClass}
          value={filters.search}
          onChange={(e) => set('search', e.target.value)}
        />
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          <Chip selected={filters.category === null} onClick={() => set('category', null)}>
            All
          </Chip>
          {CATEGORIES.map((c) => (
            <Chip key={c} selected={filters.category === c} onClick={() => set('category', filters.category === c ? null : c)}>
              {CATEGORY_LABELS[c]}
            </Chip>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <select
            aria-label="Color"
            className={`${inputClass} py-2 text-sm`}
            value={filters.color ?? ''}
            onChange={(e) => set('color', (e.target.value || null) as ClosetFilters['color'])}
          >
            <option value="">Any color</option>
            {COLORS.map((c) => (
              <option key={c} value={c}>
                {label(c)}
              </option>
            ))}
          </select>
          <select
            aria-label="Season"
            className={`${inputClass} py-2 text-sm`}
            value={filters.season ?? ''}
            onChange={(e) => set('season', (e.target.value || null) as ClosetFilters['season'])}
          >
            <option value="">Any season</option>
            {SEASONS.map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </select>
          <select
            aria-label="Status"
            className={`${inputClass} py-2 text-sm`}
            value={filters.status}
            onChange={(e) => set('status', e.target.value as ClosetFilters['status'])}
          >
            <option value="active">Active</option>
            <option value="all">All</option>
            {ITEM_STATUSES.map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between text-sm text-stone-500">
        <span>
          {shown.length} of {all.length} items
        </span>
        {filtered && (
          <button type="button" className="underline" onClick={() => setFilters(defaultFilters)}>
            Reset filters
          </button>
        )}
      </div>

      <ErrorText error={items.error} />
      {items.isPending ? null : all.length === 0 ? (
        <div className="mt-4">
          <Empty>Your closet is empty. Add your first items to get started.</Empty>
        </div>
      ) : (
        <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
          {shown.map((item) => (
            <li key={item.id}>
              <Link to={`/closet/${item.id}`} className="block">
                <ItemImage src={images[item.id]} alt={item.name ?? item.subcategory ?? item.category} className="aspect-square" />
                <div className="mt-1 flex items-center gap-1">
                  {item.colors.slice(0, 3).map((c) => (
                    <Swatch key={c} color={COLOR_HEX[c as keyof typeof COLOR_HEX] ?? '#ccc'} className="h-2.5 w-2.5" />
                  ))}
                  <span className="truncate text-xs text-stone-700">{item.name ?? item.subcategory}</span>
                </div>
                {item.status !== 'available' && <span className="text-[11px] text-stone-500">{label(item.status)}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
