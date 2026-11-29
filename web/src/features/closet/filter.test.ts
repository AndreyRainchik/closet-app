import { describe, expect, it } from 'vitest'
import { defaultFilters, filterItems, filtersFromParams, filtersToParams } from './filter'

const item = (over: Record<string, unknown>) => ({
  category: 'top', colors: ['navy'], seasons: ['fall'], status: 'available', name: 'Navy crewneck',
  subcategory: 'crewneck sweater', brand: 'Uniqlo', material: 'merino wool', pattern: 'solid', ...over,
}) as Parameters<typeof filterItems>[0][number]

const items = [
  item({ name: 'Navy crewneck' }),
  item({ name: 'Black jeans', category: 'bottom', colors: ['black'], seasons: ['fall', 'winter'], subcategory: 'jeans', material: 'denim', brand: null }),
  item({ name: 'Old tee', status: 'retired', colors: ['light_blue'], seasons: ['summer'], subcategory: 't-shirt' }),
  item({ name: 'Rain shell', category: 'outer', status: 'laundry', colors: ['olive'], seasons: ['spring', 'fall'] }),
]
const names = (f: Partial<typeof defaultFilters>) => filterItems(items, { ...defaultFilters, ...f }).map((i) => i.name)

describe('filterItems', () => {
  it('hides retired items by default', () => {
    expect(names({})).toEqual(['Navy crewneck', 'Black jeans', 'Rain shell'])
  })
  it('shows everything with status all, or one status', () => {
    expect(names({ status: 'all' })).toHaveLength(4)
    expect(names({ status: 'retired' })).toEqual(['Old tee'])
  })
  it('filters by category, color and season together', () => {
    expect(names({ category: 'bottom' })).toEqual(['Black jeans'])
    expect(names({ season: 'fall', color: 'olive' })).toEqual(['Rain shell'])
  })
  it('search matches all words across fields, ignoring case and underscores', () => {
    expect(names({ search: 'DENIM black' })).toEqual(['Black jeans'])
    expect(names({ search: 'light blue', status: 'all' })).toEqual(['Old tee'])
    expect(names({ search: 'merino jeans' })).toEqual([])
  })
})

describe('filters in the URL', () => {
  it('round-trips non-default filters', () => {
    const f = { category: 'outer', color: 'olive', season: 'fall', status: 'all', search: 'rain shell' } as const
    const params = filtersToParams(f)
    expect(params.toString()).toBe('category=outer&color=olive&season=fall&status=all&q=rain+shell')
    expect(filtersFromParams(params)).toEqual(f)
  })
  it('defaults give an empty query string', () => {
    expect(filtersToParams(defaultFilters).toString()).toBe('')
    expect(filtersFromParams(new URLSearchParams())).toEqual(defaultFilters)
  })
  it('ignores unknown values from a hand-edited URL', () => {
    expect(filtersFromParams(new URLSearchParams('category=hats&color=chartreuse&status=lost'))).toEqual(defaultFilters)
  })
})
