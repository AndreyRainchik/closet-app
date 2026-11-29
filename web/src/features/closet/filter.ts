import type { Item, ItemStatus } from '../../lib/supabase'
import { CATEGORIES, COLORS, SEASONS, type Category, type Color, type Season } from '../../lib/vocab'
import { ITEM_STATUSES } from './itemSchema'

export type ClosetFilters = {
  category: Category | null
  color: Color | null
  season: Season | null
  /** 'active' = everything except retired. */
  status: ItemStatus | 'active' | 'all'
  search: string
}

export const defaultFilters: ClosetFilters = { category: null, color: null, season: null, status: 'active', search: '' }

type Filterable = Pick<
  Item,
  'category' | 'colors' | 'seasons' | 'status' | 'name' | 'subcategory' | 'brand' | 'material' | 'pattern'
>

export function matchesFilters(item: Filterable, f: ClosetFilters): boolean {
  if (f.category && item.category !== f.category) return false
  if (f.color && !item.colors.includes(f.color)) return false
  if (f.season && !item.seasons.includes(f.season)) return false
  if (f.status === 'active' && item.status === 'retired') return false
  if (f.status !== 'active' && f.status !== 'all' && item.status !== f.status) return false
  const words = f.search.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length > 0) {
    const haystack = [item.name, item.subcategory, item.brand, item.material, item.pattern, item.category, ...item.colors]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .replaceAll('_', ' ')
    if (!words.every((w) => haystack.includes(w))) return false
  }
  return true
}

export function filterItems<T extends Filterable>(items: T[], f: ClosetFilters): T[] {
  return items.filter((i) => matchesFilters(i, f))
}

// ---------------------------------------------------------------------------
// Filters live in the URL (/closet?category=top&color=navy) so Back restores them.
// ---------------------------------------------------------------------------

const oneOf = <T extends string>(list: readonly T[], v: string | null): T | null =>
  v !== null && (list as readonly string[]).includes(v) ? (v as T) : null

/** Read filters from the query string; unknown values fall back to defaults. */
export function filtersFromParams(p: URLSearchParams): ClosetFilters {
  const status = p.get('status')
  return {
    category: oneOf(CATEGORIES, p.get('category')),
    color: oneOf(COLORS, p.get('color')),
    season: oneOf(SEASONS, p.get('season')),
    status: status === 'all' ? 'all' : (oneOf(ITEM_STATUSES, status) ?? 'active'),
    search: p.get('q') ?? '',
  }
}

/** Only non-default filters, so a plain /closet stays clean. */
export function filtersToParams(f: ClosetFilters): URLSearchParams {
  const p = new URLSearchParams()
  if (f.category) p.set('category', f.category)
  if (f.color) p.set('color', f.color)
  if (f.season) p.set('season', f.season)
  if (f.status !== 'active') p.set('status', f.status)
  if (f.search) p.set('q', f.search)
  return p
}
