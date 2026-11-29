import { describe, expect, it } from 'vitest'
import { emptyForm, formFromDraft, formFromTags, ItemFormSchema } from './itemSchema'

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

describe('formFromDraft', () => {
  const tags = { name: 'Navy chinos', category: 'bottom', colors: ['navy'], brand: null, warmth: 2 }
  it('uses page price, link and brand on top of AI tags', () => {
    const f = formFromDraft({
      tags,
      source_url: 'https://shop.example.com/chino',
      source: { name: 'Organic Cotton Chino', brand: 'Quince', price: 49.9, currency: 'USD' },
    })
    expect(f).toMatchObject({ name: 'Navy chinos', brand: 'Quince', price: '49.9', source_url: 'https://shop.example.com/chino', category: 'bottom' })
  })
  it('works for photo drafts with no source', () => {
    const f = formFromDraft({ tags: { ...tags, brand: 'Levi’s' }, source_url: null, source: null })
    expect(f).toMatchObject({ brand: 'Levi’s', price: '', source_url: '' })
  })
  it('falls back to the page name when the AI gave none', () => {
    expect(formFromDraft({ tags: { ...tags, name: '' }, source_url: null, source: { name: 'Rain Shell' } }).name).toBe('Rain Shell')
  })
})
