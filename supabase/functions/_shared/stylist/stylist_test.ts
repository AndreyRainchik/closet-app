import { assert, assertEquals } from 'jsr:@std/assert@1'
import { generateCandidates, validatePicks } from './candidates.ts'
import { addDays, localDate, localMinutes, seasonFor, timeToMinutes } from './dates.ts'
import { allowedWarmth, itemAllowed, planDay, RAIN_THRESHOLD, type StylistItem, warmthFor } from './rules.ts'
import { type DayWeather, formatRange, summarizeDay } from './weather.ts'

const day = (over: Partial<DayWeather> = {}): DayWeather => ({
  date: '2026-11-30', feelsLow: 10, feelsHigh: 16, tempLow: 11, tempHigh: 17,
  precipProb: 10, precipMm: 0, windMax: 10, code: 2, ...over,
})

let n = 0
const item = (category: string, warmth: number, over: Partial<StylistItem> = {}): StylistItem => ({
  id: `${category}-${warmth}-${n++}`, name: `${category} w${warmth}`, category, subcategory: null,
  colors: ['navy'], pattern: 'solid', material: null, warmth, formality: 2, seasons: [], waterproof: false,
  status: 'available', ...over,
})

// ---------------------------------------------------------------------------
// Weather rules
// ---------------------------------------------------------------------------

Deno.test('warmthFor maps felt temperature onto the 1–5 scale and clamps', () => {
  assertEquals(warmthFor(27), 1)
  assertEquals(warmthFor(15), 3)
  assertEquals(warmthFor(3), 5)
  assertEquals(warmthFor(40), 1)
  assertEquals(warmthFor(-20), 5)
})

Deno.test('hot dry day: no outer layer, light top', () => {
  const plan = planDay(day({ feelsLow: 24, feelsHigh: 31 }), 0, 'summer')
  assertEquals(plan.needsOuter, false)
  assertEquals(itemAllowed(item('top', 1), 'top', plan), true)
  assertEquals(itemAllowed(item('top', 4), 'top', plan), false)
})

Deno.test('cold morning needs an outer; top is chosen for the warm part of the day', () => {
  const plan = planDay(day({ feelsLow: 4, feelsHigh: 14 }), 0, 'fall')
  assertEquals(plan.needsOuter, true)
  assert(plan.target.outer > plan.target.top)
  assertEquals(itemAllowed(item('outer', 4), 'outer', plan), true)
  assertEquals(itemAllowed(item('outer', 1), 'outer', plan), false)
})

Deno.test('rain at the threshold requires an outer even when warm', () => {
  const plan = planDay(day({ feelsLow: 20, feelsHigh: 25, precipProb: RAIN_THRESHOLD }), 0, 'summer')
  assertEquals(plan.rain, true)
  assertEquals(plan.needsOuter, true)
  const shell = item('outer', 1, { waterproof: true })
  assertEquals(itemAllowed(shell, 'outer', plan, { requireWaterproofOuter: true }), true)
  assertEquals(itemAllowed(item('outer', 1), 'outer', plan, { requireWaterproofOuter: true }), false)
  assertEquals(planDay(day({ precipProb: RAIN_THRESHOLD - 1, feelsLow: 20 }), 0, 'summer').rain, false)
})

Deno.test('wind makes the outer layer warmer', () => {
  const calm = planDay(day({ feelsLow: 8 }), 0, 'fall')
  const windy = planDay(day({ feelsLow: 8, windMax: 40 }), 0, 'fall')
  assert(windy.target.outer > calm.target.outer)
})

Deno.test('warmth offset: runs cold dresses as if 3°C colder per step', () => {
  const neutral = planDay(day({ feelsLow: 17, feelsHigh: 22 }), 0, 'spring')
  const cold = planDay(day({ feelsLow: 17, feelsHigh: 22 }), 1, 'spring')
  assertEquals(neutral.needsOuter, false)
  assertEquals(cold.needsOuter, true)
  assertEquals(cold.feelsLow, 14)
  assert(planDay(day(), -2, 'fall').target.top < neutral.target.top + 5)
})

Deno.test('unavailable items and recently worn tops are excluded; bottoms may repeat', () => {
  const plan = planDay(day(), 0, 'fall')
  const top = item('top', 3)
  assertEquals(itemAllowed({ ...top, status: 'laundry' }, 'top', plan), false)
  assertEquals(itemAllowed(top, 'top', plan, { daysSinceWorn: 1 }), false)
  assertEquals(itemAllowed(top, 'top', plan, { daysSinceWorn: 3 }), true)
  assertEquals(itemAllowed(top, 'top', plan, { daysSinceWorn: 1, ignoreRecency: true }), true)
  assertEquals(itemAllowed(item('bottom', 3), 'bottom', plan, { daysSinceWorn: 0 }), true)
  assertEquals(itemAllowed(item('bottom', 3), 'top', plan), false)
})

// ---------------------------------------------------------------------------
// Candidates
// ---------------------------------------------------------------------------

const closet = () => [
  item('top', 2), item('top', 3, { colors: ['white'] }), item('top', 4, { colors: ['gray'] }), item('top', 1),
  item('bottom', 2), item('bottom', 3, { colors: ['black'] }),
  item('shoes', 2), item('shoes', 3, { waterproof: true }),
  item('outer', 2, { waterproof: true, colors: ['olive'] }), item('outer', 4), item('outer', 5),
  item('one_piece', 2, { colors: ['red'] }),
]

Deno.test('candidates cover every needed slot and respect the rules', () => {
  const items = closet()
  const w = day({ feelsLow: 6, feelsHigh: 13 })
  const plan = planDay(w, 0, 'fall')
  const res = generateCandidates({ items, plan, daysSinceWorn: {}, dailyFormality: 2 }, (r) => planDay(w, 0, 'fall', r))
  assertEquals(res.relaxLevel, 0)
  assert(res.candidates.length > 0)
  const byId = new Map(items.map((i) => [i.id, i]))
  for (const c of res.candidates) {
    const slots = c.items.map((x) => x.slot)
    assert(slots.includes('outer') && slots.includes('shoes'), JSON.stringify(slots))
    assert((slots.includes('top') && slots.includes('bottom')) || slots.includes('one_piece'))
    for (const x of c.items) assert(itemAllowed(byId.get(x.item_id)!, x.slot, plan))
  }
  assertEquals(res.candidates[0]!.id, 'C1')
  // Sorted best first.
  assert(res.candidates.every((c, i, a) => i === 0 || a[i - 1]!.score >= c.score))
})

Deno.test('rainy day picks the waterproof outer when one fits', () => {
  const items = closet()
  const w = day({ feelsLow: 14, feelsHigh: 19, precipProb: 80 })
  const res = generateCandidates(
    { items, plan: planDay(w, 0, 'fall'), daysSinceWorn: {}, dailyFormality: 2 },
    (r) => planDay(w, 0, 'fall', r),
  )
  const byId = new Map(items.map((i) => [i.id, i]))
  assertEquals(res.missingRainLayer, false)
  for (const c of res.candidates) {
    const outer = c.items.find((x) => x.slot === 'outer')
    assert(outer && byId.get(outer.item_id)!.waterproof)
  }
})

Deno.test('rules loosen when nothing fits, and say so', () => {
  const items = [item('top', 5), item('bottom', 5)]
  const w = day({ feelsLow: 28, feelsHigh: 33 })
  const res = generateCandidates(
    { items, plan: planDay(w, 0, 'summer'), daysSinceWorn: {}, dailyFormality: 2 },
    (r) => planDay(w, 0, 'summer', r),
  )
  assert(res.relaxLevel > 0)
  assertEquals(res.candidates.length, 1)
})

Deno.test('no item appears in more than 4 candidates', () => {
  const items = [...closet(), ...Array.from({ length: 6 }, () => item('top', 3)), ...Array.from({ length: 4 }, () => item('bottom', 3))]
  const w = day()
  const res = generateCandidates({ items, plan: planDay(w, 0, 'fall'), daysSinceWorn: {}, dailyFormality: 2 }, (r) => planDay(w, 0, 'fall', r))
  const counts = new Map<string, number>()
  for (const c of res.candidates) for (const x of c.items) counts.set(x.item_id, (counts.get(x.item_id) ?? 0) + 1)
  assert([...counts.values()].every((v) => v <= 4))
  assert(res.candidates.length <= 20)
})

Deno.test('validatePicks drops picks with missing or unavailable items', () => {
  const ok = { items: [{ slot: 'top' as const, item_id: 'a' }] }
  const gone = { items: [{ slot: 'top' as const, item_id: 'zzz' }] }
  const dirty = { items: [{ slot: 'top' as const, item_id: 'b' }] }
  const map = new Map([['a', { status: 'available' }], ['b', { status: 'laundry' }]])
  assertEquals(validatePicks([ok, gone, dirty], map), [ok])
})

// ---------------------------------------------------------------------------
// Weather summary + dates
// ---------------------------------------------------------------------------

Deno.test('summarizeDay uses only 7:00–22:00 of the requested date', () => {
  const time = Array.from({ length: 48 }, (_, i) => `${i < 24 ? '2026-11-30' : '2026-12-01'}T${String(i % 24).padStart(2, '0')}:00`)
  const temp = time.map((_, i) => (i % 24 === 3 ? -10 : 5 + (i % 24) / 2)) // 3am outlier ignored
  const s = summarizeDay({
    time,
    temperature_2m: temp,
    apparent_temperature: temp.map((t) => t - 2),
    precipitation_probability: time.map((_, i) => (i === 23 ? 100 : i % 24 === 15 ? 60 : 5)),
    precipitation: time.map(() => 0.5),
    wind_speed_10m: time.map(() => 12),
    weather_code: time.map((_, i) => (i % 24 === 15 ? 61 : 2)),
  }, '2026-11-30')!
  assertEquals(s.tempLow, 8.5) // 7:00
  assertEquals(s.tempHigh, 16) // 22:00
  assertEquals(s.feelsLow, 6.5)
  assertEquals(s.precipProb, 60) // 23:00's 100% is outside the window
  assertEquals(s.precipMm, 8)
  assertEquals(s.code, 61)
  assertEquals(summarizeDay({ ...{ time: [], temperature_2m: [], apparent_temperature: [], precipitation_probability: [], precipitation: [], wind_speed_10m: [], weather_code: [] } }, '2026-11-30'), null)
})

Deno.test('local date and time in a time zone', () => {
  const now = new Date('2026-11-30T05:30:00Z')
  assertEquals(localDate('America/Chicago', now), '2026-11-29')
  assertEquals(localDate('Europe/Berlin', now), '2026-11-30')
  assertEquals(localMinutes('UTC', now), 330)
  assertEquals(localDate('Not/AZone', now), '2026-11-30')
  assertEquals(timeToMinutes('07:15:00'), 435)
  assertEquals(addDays('2026-12-31', 1), '2027-01-01')
})

Deno.test('season flips south of the equator', () => {
  assertEquals(seasonFor('2026-12-15', 41.9), 'winter')
  assertEquals(seasonFor('2026-12-15', -33.9), 'summer')
  assertEquals(seasonFor('2026-04-02', 41.9), 'spring')
})

Deno.test('formatRange in both units', () => {
  assertEquals(formatRange(10, 20, 'metric'), '10–20°C')
  assertEquals(formatRange(10, 20, 'imperial'), '50–68°F')
})

Deno.test('allowedWarmth lists the whole warmth levels that qualify', () => {
  const plan = planDay(day({ feelsLow: 4, feelsHigh: 14 }), 0, 'fall')
  // Every level in the range passes warmthFits, the neighbours don't.
  for (const slot of ['top', 'bottom', 'outer', 'shoes'] as const) {
    const r = allowedWarmth(plan, slot)!
    for (let w = 1; w <= 5; w++) {
      assertEquals(itemAllowed(item(slot, w), slot, plan), w >= r.min && w <= r.max, `${slot} ${w}`)
    }
  }
})

Deno.test('generateCandidates reports the loosened plan it actually used', () => {
  const items = [item('top', 5), item('bottom', 5)]
  const w = day({ feelsLow: 28, feelsHigh: 33 })
  const strict = planDay(w, 0, 'summer')
  const res = generateCandidates({ items, plan: strict, daysSinceWorn: {}, dailyFormality: 2 }, (r) => planDay(w, 0, 'summer', r))
  assert(res.plan.tolerance.top > strict.tolerance.top)
  assertEquals(allowedWarmth(res.plan, 'top'), { min: 1, max: 5 })
})

Deno.test('generateCandidates reports when the outer had to be waterproof', () => {
  const items = closet()
  const w = day({ feelsLow: 14, feelsHigh: 19, precipProb: 80 })
  const res = generateCandidates({ items, plan: planDay(w, 0, 'fall'), daysSinceWorn: {}, dailyFormality: 2 }, (r) => planDay(w, 0, 'fall', r))
  assertEquals(res.waterproofOuter, true)
})

Deno.test('cold day: a blazer is not an outer layer, a wool overcoat is', () => {
  const blazer = item('outer', 3, { name: 'Wool blazer', formality: 4 })
  const overcoat = item('outer', 4, { name: 'Wool overcoat', formality: 4 })
  const parka = item('outer', 5)
  for (const feelsLow of [10, 6, 0, -8]) {
    const plan = planDay(day({ feelsLow, feelsHigh: feelsLow + 6 }), 0, 'winter')
    assertEquals(itemAllowed(blazer, 'outer', plan), false, `blazer at ${feelsLow}`)
    assertEquals(itemAllowed(overcoat, 'outer', plan), true, `overcoat at ${feelsLow}`)
    assertEquals(itemAllowed(parka, 'outer', plan), true, `parka at ${feelsLow}`)
    assertEquals(allowedWarmth(plan, 'outer')!.min, 4)
  }
})

Deno.test('cool but not cold: a blazer or a rain shell still works as the outer layer', () => {
  const plan = planDay(day({ feelsLow: 13, feelsHigh: 19 }), 0, 'fall')
  assertEquals(plan.needsOuter, true)
  assertEquals(itemAllowed(item('outer', 3), 'outer', plan), true)
  const wet = planDay(day({ feelsLow: 14, feelsHigh: 19, precipProb: 80 }), 0, 'fall')
  assertEquals(itemAllowed(item('outer', 2, { waterproof: true }), 'outer', wet), true)
})

Deno.test('the coat floor starts around 10°C felt', () => {
  assertEquals(allowedWarmth(planDay(day({ feelsLow: 10 }), 0, 'fall'), 'outer')!.min, 4)
  assert(allowedWarmth(planDay(day({ feelsLow: 11.5 }), 0, 'fall'), 'outer')!.min <= 3)
})

Deno.test('warm rain: a light shell is still fine, a heavy coat is not', () => {
  const plan = planDay(day({ feelsLow: 19, feelsHigh: 24, precipProb: 80 }), 0, 'summer')
  assertEquals(plan.coldOuter, false)
  assertEquals(itemAllowed(item('outer', 1, { waterproof: true }), 'outer', plan), true)
  assertEquals(itemAllowed(item('outer', 5, { waterproof: true }), 'outer', plan), false)
})

Deno.test('cold day ranking puts the overcoat ahead of the blazer when both fit loosened rules', () => {
  const items = [item('top', 3), item('bottom', 3), item('shoes', 3), item('outer', 3, { name: 'blazer' }), item('outer', 4, { name: 'coat' })]
  const w = day({ feelsLow: 5, feelsHigh: 11 })
  const res = generateCandidates({ items, plan: planDay(w, 0, 'winter'), daysSinceWorn: {}, dailyFormality: 2 }, (r) => planDay(w, 0, 'winter', r))
  const outerOf = (i: number) => items.find((x) => x.id === res.candidates[i]!.items.find((p) => p.slot === 'outer')!.item_id)!.name
  assertEquals(res.relaxLevel, 0)
  assertEquals(res.candidates.length, 1)
  assertEquals(outerOf(0), 'coat')
})

Deno.test('plans saved before minWarmth existed still work', () => {
  const plan = planDay(day({ feelsLow: 5 }), 0, 'winter')
  const old = { ...plan, minWarmth: undefined, coldOuter: undefined }
  assertEquals(allowedWarmth(old, 'outer')!.min, Math.ceil(plan.target.outer - plan.tolerance.outer))
  assertEquals(itemAllowed(item('outer', 4), 'outer', old), true)
})
