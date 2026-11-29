// Build and score outfit candidates in code. The best ~20 go to the LLM as text.
import type { DayPlan, Slot, StylistItem } from './rules.ts'
import { itemAllowed } from './rules.ts'

export type CandidateItem = { slot: Slot; item_id: string }

export type Candidate = {
  id: string
  items: CandidateItem[]
  score: number
}

export type GenerateInput = {
  items: StylistItem[]
  plan: DayPlan
  /** Days since each item was last worn (only items worn recently need an entry). */
  daysSinceWorn: Record<string, number>
  dailyFormality: number
  /** How many candidates to return. */
  limit?: number
}

export type GenerateResult = {
  candidates: Candidate[]
  /** 0 = strict rules; higher = rules were loosened to find anything. */
  relaxLevel: number
  /** Rain is likely but the closet has no waterproof outer layer that fits. */
  missingRainLayer: boolean
  /** The plan the returned candidates were built with (loosened if relaxLevel > 0). */
  plan: DayPlan
  /** Whether the outer layer had to be waterproof. */
  waterproofOuter: boolean
}

const NEUTRALS = new Set(['black', 'white', 'gray', 'cream', 'beige', 'navy', 'brown', 'denim'])
const PER_SLOT = { top: 8, bottom: 8, one_piece: 6, outer: 4, shoes: 5 } as const
const MAX_USES_PER_ITEM = 4

/** Score of one item on its own: closeness to target warmth, season, recent wear. */
function itemScore(item: StylistItem, slot: Slot, plan: DayPlan, daysSinceWorn: number | undefined): number {
  const gap = item.warmth - plan.target[slot]
  // On cold days an under-warm outer layer is worse than an over-warm one.
  let s = -Math.abs(gap) * (slot === 'outer' && plan.coldOuter && gap < 0 ? 2 : 1)
  if (item.seasons.length > 0 && !item.seasons.includes(plan.season)) s -= 0.5
  if (daysSinceWorn !== undefined && daysSinceWorn < 7) s -= 0.6 * (1 - daysSinceWorn / 7)
  if (slot === 'shoes' && plan.rain && !item.waterproof) s -= 0.8
  return s
}

/** Whole-outfit score: item scores plus formality coherence, color and pattern balance. */
export function outfitScore(
  parts: { item: StylistItem; slot: Slot }[],
  plan: DayPlan,
  daysSinceWorn: Record<string, number>,
  dailyFormality: number,
): number {
  let s = parts.reduce((acc, p) => acc + itemScore(p.item, p.slot, plan, daysSinceWorn[p.item.id]), 0)
  const formalities = parts.map((p) => p.item.formality)
  const spread = Math.max(...formalities) - Math.min(...formalities)
  if (spread > 1) s -= (spread - 1) * 1.2
  const avg = formalities.reduce((a, b) => a + b, 0) / formalities.length
  s -= Math.abs(avg - dailyFormality) * 0.8
  const statement = new Set(parts.flatMap((p) => p.item.colors.slice(0, 1)).filter((c) => !NEUTRALS.has(c)))
  if (statement.size > 2) s -= (statement.size - 2) * 1
  const patterned = parts.filter((p) => p.item.pattern && p.item.pattern !== 'solid').length
  if (patterned > 1) s -= (patterned - 1) * 1.5
  return Math.round(s * 100) / 100
}

function bestFor(slot: Slot, input: GenerateInput, relax: { ignoreRecency: boolean; requireWaterproofOuter: boolean }) {
  const { items, plan, daysSinceWorn } = input
  return items
    .filter((i) =>
      itemAllowed(i, slot, plan, {
        daysSinceWorn: daysSinceWorn[i.id],
        ignoreRecency: relax.ignoreRecency,
        requireWaterproofOuter: relax.requireWaterproofOuter,
      }),
    )
    .map((i) => ({ i, s: itemScore(i, slot, plan, daysSinceWorn[i.id]) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, PER_SLOT[slot])
    .map((x) => x.i)
}

/**
 * Generate candidates for a plan. Bodies are top+bottom or a one-piece; shoes and outer are
 * added when the closet has any (outer only when the plan needs one). Returns [] if no body fits.
 */
export function buildCandidates(
  input: GenerateInput,
  relax: { ignoreRecency: boolean; requireWaterproofOuter: boolean },
): Candidate[] {
  const has = (slot: Slot) => input.items.some((i) => i.category === slot && i.status === 'available')
  const tops = bestFor('top', input, relax)
  const bottoms = bestFor('bottom', input, relax)
  const onePieces = bestFor('one_piece', input, relax)
  const shoes = has('shoes') ? bestFor('shoes', input, relax) : []
  const outers = input.plan.needsOuter && has('outer') ? bestFor('outer', input, relax) : []
  if (has('shoes') && shoes.length === 0) return []
  if (input.plan.needsOuter && has('outer') && outers.length === 0) return []

  const bodies: { item: StylistItem; slot: Slot }[][] = [
    ...tops.flatMap((t) => bottoms.map((b) => [{ item: t, slot: 'top' as Slot }, { item: b, slot: 'bottom' as Slot }])),
    ...onePieces.map((o) => [{ item: o, slot: 'one_piece' as Slot }]),
  ]
  const shoeOptions: ({ item: StylistItem; slot: Slot } | null)[] = shoes.length ? shoes.map((s) => ({ item: s, slot: 'shoes' as Slot })) : [null]
  const outerOptions: ({ item: StylistItem; slot: Slot } | null)[] = outers.length ? outers.map((o) => ({ item: o, slot: 'outer' as Slot })) : [null]

  const scored: Candidate[] = []
  for (const body of bodies) {
    for (const shoe of shoeOptions) {
      for (const outer of outerOptions) {
        const parts = [...body, ...(outer ? [outer] : []), ...(shoe ? [shoe] : [])]
        scored.push({
          id: '',
          items: parts.map((p) => ({ slot: p.slot, item_id: p.item.id })),
          score: outfitScore(parts, input.plan, input.daysSinceWorn, input.dailyFormality),
        })
      }
    }
  }
  scored.sort((a, b) => b.score - a.score)

  // Keep variety: no item in more than MAX_USES_PER_ITEM candidates.
  const uses = new Map<string, number>()
  const out: Candidate[] = []
  for (const c of scored) {
    if (c.items.some((p) => (uses.get(p.item_id) ?? 0) >= MAX_USES_PER_ITEM)) continue
    for (const p of c.items) uses.set(p.item_id, (uses.get(p.item_id) ?? 0) + 1)
    out.push({ ...c, id: `C${out.length + 1}` })
    if (out.length >= (input.limit ?? 20)) break
  }
  return out
}

/** Strict rules first; loosen step by step until something fits. */
export function generateCandidates(input: GenerateInput, replan: (relax: number) => DayPlan): GenerateResult {
  const wantsRainLayer = input.plan.rain && input.items.some((i) => i.category === 'outer' && i.status === 'available')
  const ladder = [
    { relax: 0, ignoreRecency: false, requireWaterproofOuter: wantsRainLayer },
    { relax: 0, ignoreRecency: false, requireWaterproofOuter: false },
    { relax: 1, ignoreRecency: true, requireWaterproofOuter: false },
    { relax: 3, ignoreRecency: true, requireWaterproofOuter: false },
  ]
  for (const [level, step] of ladder.entries()) {
    const plan = step.relax === 0 ? input.plan : replan(step.relax)
    const candidates = buildCandidates({ ...input, plan }, step)
    if (candidates.length > 0) {
      return {
        candidates,
        relaxLevel: level === 1 ? 0 : level, // dropping only the rain-layer requirement isn't "relaxed" warmth
        missingRainLayer: wantsRainLayer ? level >= 1 : input.plan.rain && !input.items.some((i) => i.category === 'outer'),
        plan,
        waterproofOuter: step.requireWaterproofOuter,
      }
    }
  }
  return { candidates: [], relaxLevel: ladder.length, missingRainLayer: input.plan.rain, plan: input.plan, waterproofOuter: false }
}

/** Keep only picks whose items all exist, belong to the user, and are available. */
export function validatePicks<T extends { items: CandidateItem[] }>(picks: T[], items: Map<string, { status: string }>): T[] {
  return picks.filter((p) => p.items.length > 0 && p.items.every((x) => items.get(x.item_id)?.status === 'available'))
}
