import { assertEquals, assertThrows } from 'jsr:@std/assert@1'
import { type ItemTagsWire, normalizeTags } from './schemas.ts'

const base: ItemTagsWire = {
  name: ' Navy crewneck ',
  category: 'top',
  subcategory: 'Crewneck Sweater',
  colors: ['navy'],
  pattern: 'solid',
  material: 'wool',
  warmth: 4,
  formality: 3,
  seasons: ['fall', 'winter'],
  waterproof: false,
  brand: null,
}

Deno.test('normalizeTags keeps a valid answer, tidying strings', () => {
  const t = normalizeTags(base)
  assertEquals(t.name, 'Navy crewneck')
  assertEquals(t.subcategory, 'crewneck sweater')
  assertEquals(t.warmth, 4)
})

Deno.test('normalizeTags clamps scales and trims colors', () => {
  const t = normalizeTags({ ...base, warmth: 7, formality: 0.4, colors: ['navy', 'white', 'navy', 'red', 'gray'] })
  assertEquals(t.warmth, 5)
  assertEquals(t.formality, 1)
  assertEquals(t.colors, ['navy', 'white', 'red'])
})

Deno.test('normalizeTags fills empty seasons and blanks to null', () => {
  const t = normalizeTags({ ...base, seasons: [], material: '  ', brand: '' })
  assertEquals(t.seasons, ['spring', 'summer', 'fall', 'winter'])
  assertEquals(t.material, null)
  assertEquals(t.brand, null)
})

Deno.test('normalizeTags rejects an answer with no colors', () => {
  assertThrows(() => normalizeTags({ ...base, colors: [] }))
})
