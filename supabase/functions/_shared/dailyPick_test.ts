import { assertEquals, assertStringIncludes } from 'jsr:@std/assert@1'
import { describeCandidate, describeWeather, feedbackLines, pushText } from './dailyPick.ts'
import { planDay, type StylistItem } from './stylist/rules.ts'

const it = (id: string, over: Partial<StylistItem>): StylistItem => ({
  id, name: null, category: 'top', subcategory: null, colors: ['navy'], pattern: 'solid', material: null,
  warmth: 3, formality: 2, seasons: [], waterproof: false, status: 'available', ...over,
})

Deno.test('describeCandidate lists slot, name and the details the stylist needs', () => {
  const byId = new Map([
    ['a', it('a', { name: 'Navy crewneck', material: 'wool', warmth: 4, formality: 3 })],
    ['b', it('b', { category: 'outer', subcategory: 'rain shell', colors: ['olive'], waterproof: true, warmth: 2, pattern: 'camo' })],
  ])
  const text = describeCandidate({ id: 'C1', score: 0, items: [{ slot: 'top', item_id: 'a' }, { slot: 'outer', item_id: 'b' }] }, byId)
  assertEquals(text, 'top Navy crewneck (wool, navy, warmth 4, formality 3) · outer rain shell (olive, camo, waterproof, warmth 2, formality 2)')
})

Deno.test('describeWeather includes rain, wind and loosened-rule notes', () => {
  const w = { date: '2026-11-30', feelsLow: 4.2, feelsHigh: 11.8, tempLow: 6, tempHigh: 13, precipProb: 70, precipMm: 3.4, windMax: 27.6, code: 61 }
  const text = describeWeather(w, { relaxLevel: 1, missingRainLayer: true })
  assertStringIncludes(text, 'Monday, daytime: feels like 4–12°C (actual 6–13°C)')
  assertStringIncludes(text, '70% chance of rain (3.4 mm), wind up to 28 km/h, rain')
  assertStringIncludes(text, 'no waterproof layer')
  assertStringIncludes(text, 'loosened')
})

Deno.test('feedbackLines describe worn, swapped, skipped days with item names', () => {
  const names = new Map([['a', 'Navy crewneck'], ['b', 'Gray chinos'], ['s1', 'White sneakers'], ['s2', 'Brown boots']])
  const lines = feedbackLines(
    [
      { date: '2026-11-28', feedback: 'swapped', chosen_index: 0, reason: null, candidates: [{ items: [{ item_id: 'a' }, { item_id: 's2' }], swapped: [{ slot: 'shoes', from: 's1', to: 's2' }] }] },
      { date: '2026-11-27', feedback: 'skipped', chosen_index: null, reason: 'too "formal" <b>', candidates: [] },
      { date: '2026-11-26', feedback: 'worn', chosen_index: 1, reason: null, candidates: [{ items: [] }, { items: [{ item_id: 'a' }, { item_id: 'gone' }] }] },
      { date: '2026-11-25', feedback: null, chosen_index: null, reason: null, candidates: [] },
    ],
    names,
  )
  assertEquals(lines, [
    '2026-11-28: wore Navy crewneck, Brown boots but swapped shoes White sneakers → Brown boots',
    '2026-11-27: skipped all picks (said: "too formal b")',
    '2026-11-26: wore Navy crewneck, a removed item as suggested',
  ])
})

Deno.test('pushText uses the user units and the top pick', () => {
  const t = pushText({
    pick: {},
    names: new Map([['a', 'Navy crewneck'], ['b', 'Gray chinos']]),
    weather: {
      date: '2026-11-30', feelsLow: 4, feelsHigh: 12, tempLow: 5, tempHigh: 13, precipProb: 70, precipMm: 2, windMax: 10, code: 61,
      relaxLevel: 0, missingRainLayer: false, units: 'imperial',
      target: { plan: planDay({ date: '2026-11-30', feelsLow: 4, feelsHigh: 12, tempLow: 5, tempHigh: 13, precipProb: 70, precipMm: 2, windMax: 10, code: 61 }, 0, 'fall'), warmthOffset: 0, dailyFormality: 2, waterproofOuter: true },
    },
    picks: [{ id: 'C1', score: 0, reason: '', source: 'ai', items: [{ slot: 'top', item_id: 'a' }, { slot: 'bottom', item_id: 'b' }] }],
  })
  assertEquals(t, { title: 'Today 39–54°F · 70% rain', body: 'Navy crewneck, Gray chinos' })
})
