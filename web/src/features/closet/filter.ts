import type { Item, ItemStatus } from '../../lib/supabase'
import type { Category, Color, Season } from '../../lib/vocab'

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
