import { assertEquals } from 'jsr:@std/assert@1'
import { correctionFor, recentCorrections } from './corrections.ts'

const ai = {
  name: 'Gray hoodie', category: 'top', subcategory: 'hoodie', colors: ['gray'], pattern: 'solid',
  material: 'cotton', warmth: 3, formality: 1, seasons: ['fall', 'spring'], waterproof: false, brand: null,
}
const saved = (over: Record<string, unknown> = {}) => ({ ...ai, ai_raw: { tags: ai }, ...over })

Deno.test('no correction when the user kept the AI tags (order and case ignored)', () => {
  assertEquals(correctionFor(saved({ seasons: ['spring', 'fall'], subcategory: 'Hoodie' })), null)
})

Deno.test('lists each changed field with AI and user values', () => {
  const c = correctionFor(saved({ warmth: 4, colors: ['charcoal'] }))
  assertEquals(c?.subject, 'Gray hoodie')
  assertEquals(c?.changes, [
    { field: 'colors', ai: ['gray'], user: ['charcoal'] },
    { field: 'warmth', ai: 3, user: 4 },
  ])
})

Deno.test('items without AI tags are skipped', () => {
  assertEquals(correctionFor({ ...ai, ai_raw: null }), null)
})

Deno.test('recentCorrections stops at the limit', () => {
  const items = Array.from({ length: 10 }, (_, i) => saved({ warmth: 5, name: `item ${i}` }))
  assertEquals(recentCorrections(items, 3).map((c) => c.subject), ['item 0', 'item 1', 'item 2'])
})
