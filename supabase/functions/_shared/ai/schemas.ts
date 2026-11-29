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
