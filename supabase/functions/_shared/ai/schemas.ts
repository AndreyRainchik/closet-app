import { z } from '../deps.ts'
import { CATEGORIES, COLORS, PATTERNS, SEASONS } from '../vocab.ts'

const scale = (what: string) => z.number().int().min(1).max(5).describe(what)

/** What tagItem() returns. Validated with zod whatever the provider. */
export const ItemTagsSchema = z.object({
  name: z.string().describe('Short display name, e.g. "Navy merino crewneck"'),
  category: z.enum(CATEGORIES),
  subcategory: z.string().describe('Specific type in lowercase, e.g. "crewneck sweater", "chelsea boots"'),
  colors: z.array(z.enum(COLORS)).min(1).max(3).describe('Dominant colors, most prominent first'),
  pattern: z.enum(PATTERNS),
  material: z.string().nullable().describe('Main material if you can tell, e.g. "wool", "denim"; else null'),
  warmth: scale('1 very light … 5 very warm'),
  formality: scale('1 lounge/athletic … 5 formal'),
  seasons: z.array(z.enum(SEASONS)).min(1),
  waterproof: z.boolean().describe('True only for rain-ready items: shell jackets, rubber or waterproof boots'),
  brand: z.string().nullable().describe('Brand only if a logo or label is clearly visible; else null'),
})
export type ItemTags = z.infer<typeof ItemTagsSchema>

/**
 * Looser shape sent to the provider as the structured-output schema. Range and length
 * limits are applied by normalizeTags() afterwards, so a slightly-off answer (four colors,
 * warmth 6) is repaired instead of thrown away.
 */
export const ItemTagsWireSchema = ItemTagsSchema.extend({
  colors: z.array(z.enum(COLORS)).describe('Dominant colors, most prominent first (1 to 3)'),
  warmth: z.number().describe('1 very light … 5 very warm'),
  formality: z.number().describe('1 lounge/athletic … 5 formal'),
  seasons: z.array(z.enum(SEASONS)),
})
export type ItemTagsWire = z.infer<typeof ItemTagsWireSchema>

const clampScale = (n: number) => Math.min(5, Math.max(1, Math.round(n)))
const blankToNull = (s: string | null) => (s && s.trim() ? s.trim() : null)

/** Repair a provider answer into valid ItemTags, or throw a zod error if it can't be. */
export function normalizeTags(wire: ItemTagsWire): ItemTags {
  return ItemTagsSchema.parse({
    ...wire,
    name: wire.name.trim(),
    subcategory: wire.subcategory.trim().toLowerCase(),
    colors: [...new Set(wire.colors)].slice(0, 3),
    warmth: clampScale(wire.warmth),
    formality: clampScale(wire.formality),
    seasons: wire.seasons.length > 0 ? [...new Set(wire.seasons)] : ['spring', 'summer', 'fall', 'winter'],
    material: blankToNull(wire.material),
    brand: blankToNull(wire.brand),
  })
}

/** What rankOutfits() asks the model for: candidate ids from the list it was given, best first. */
export const RankResponseSchema = z.object({
  picks: z
    .array(
      z.object({
        candidate: z.string().describe('A candidate id from the list, e.g. "C4"'),
        reason: z.string().describe('One short line (under 100 characters) on why it suits today'),
      }),
    )
    .describe('Exactly 3 different candidates, best first'),
})
export type RankResponse = z.infer<typeof RankResponseSchema>

export type RankedPick = { candidate: string; reason: string }

/**
 * Keep picks that name a real, unused candidate; trim reasons; fill up to `count` from the
 * code ranking so the user always gets a full set.
 */
export function validateRanking(
  response: RankResponse,
  candidateIds: string[],
  count = 3,
): { picks: (RankedPick & { source: 'ai' | 'code' })[]; dropped: number } {
  const known = new Set(candidateIds)
  const seen = new Set<string>()
  const picks: (RankedPick & { source: 'ai' | 'code' })[] = []
  let dropped = 0
  for (const p of response.picks) {
    const id = p.candidate.trim().toUpperCase()
    if (!known.has(id) || seen.has(id)) {
      dropped++
      continue
    }
    seen.add(id)
    const reason = p.reason.trim().replace(/\s+/g, ' ')
    picks.push({ candidate: id, reason: reason.length > 140 ? `${reason.slice(0, 139)}…` : reason, source: 'ai' })
    if (picks.length === count) break
  }
  for (const id of candidateIds) {
    if (picks.length >= count) break
    if (!seen.has(id)) {
      seen.add(id)
      picks.push({ candidate: id, reason: '', source: 'code' })
    }
  }
  return { picks, dropped }
}
