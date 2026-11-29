import { describe, expect, it } from 'vitest'
import { emptyForm, formFromTags, ItemFormSchema } from './itemSchema'

describe('formFromTags', () => {
  it('keeps known values and drops unknown ones', () => {
    const f = formFromTags({ name: 'Rain shell', category: 'outer', colors: ['olive', 'chartreuse'], warmth: 2, waterproof: true, pattern: 'paisley' })
    expect(f.category).toBe('outer')
    expect(f.colors).toEqual(['olive'])
    expect(f.warmth).toBe(2)
    expect(f.waterproof).toBe(true)
    expect(f.pattern).toBeNull()
  })
  it('falls back to defaults for garbage', () => {
    expect(formFromTags(null)).toEqual({ ...emptyForm, name: '', subcategory: '', material: '', brand: '', pattern: null })
    expect(formFromTags({ warmth: 9 }).warmth).toBe(emptyForm.warmth)
  })
})

describe('ItemFormSchema', () => {
  it('turns blanks into null and parses price', () => {
    const out = ItemFormSchema.parse({ ...emptyForm, colors: ['black'], price: ' 49.999 ', brand: '  ' })
    expect(out.price).toBe(50)
    expect(out.brand).toBeNull()
  })
  it('requires a color and a numeric price', () => {
    expect(ItemFormSchema.safeParse({ ...emptyForm }).success).toBe(false)
    expect(ItemFormSchema.safeParse({ ...emptyForm, colors: ['black'], price: 'abc' }).success).toBe(false)
  })
})
