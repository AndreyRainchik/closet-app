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

import { validateRanking } from './schemas.ts'

Deno.test('validateRanking drops unknown and duplicate ids, fills from code order', () => {
  const r = validateRanking(
    { picks: [{ candidate: 'c3', reason: ' Good  colors ' }, { candidate: 'C99', reason: 'x' }, { candidate: 'C3', reason: 'dup' }] },
    ['C1', 'C2', 'C3', 'C4'],
  )
  assertEquals(r.dropped, 2)
  assertEquals(r.picks, [
    { candidate: 'C3', reason: 'Good colors', source: 'ai' },
    { candidate: 'C1', reason: '', source: 'code' },
    { candidate: 'C2', reason: '', source: 'code' },
  ])
})

Deno.test('validateRanking caps at 3 and trims long reasons', () => {
  const r = validateRanking(
    { picks: ['C1', 'C2', 'C3', 'C4'].map((c) => ({ candidate: c, reason: 'y'.repeat(300) })) },
    ['C1', 'C2', 'C3', 'C4'],
  )
  assertEquals(r.picks.length, 3)
  assertEquals(r.picks[0]!.reason.length, 140)
})

Deno.test('validateRanking with fewer candidates than picks', () => {
  assertEquals(validateRanking({ picks: [] }, ['C1']).picks.length, 1)
})
