import { z } from 'zod'
import type { Item, ItemInsert, ItemStatus } from '../../lib/supabase'
import { CATEGORIES, COLORS, PATTERNS, SEASONS } from '../../lib/vocab'

export const ITEM_STATUSES = ['available', 'laundry', 'stored', 'retired'] as const satisfies readonly ItemStatus[]

const scale = z.number().int().min(1).max(5)
const optionalText = z.string().trim().transform((s) => (s === '' ? null : s))

/** What the item form edits. Price is a string while typing. */
export const ItemFormSchema = z.object({
  name: optionalText,
  category: z.enum(CATEGORIES, { error: 'Pick a category' }),
  subcategory: optionalText,
  colors: z.array(z.enum(COLORS)).min(1, 'Pick at least one color'),
  pattern: z.enum(PATTERNS).nullable(),
  material: optionalText,
  warmth: scale,
  formality: scale,
  seasons: z.array(z.enum(SEASONS)),
  waterproof: z.boolean(),
  status: z.enum(ITEM_STATUSES),
  brand: optionalText,
  size: optionalText,
  price: z
    .string()
    .trim()
    .refine((s) => s === '' || (!Number.isNaN(Number(s)) && Number(s) >= 0), 'Price must be a number')
    .transform((s) => (s === '' ? null : Math.round(Number(s) * 100) / 100)),
  purchase_date: optionalText,
  source_url: optionalText,
})

export type ItemFormInput = z.input<typeof ItemFormSchema>
export type ItemFormOutput = z.output<typeof ItemFormSchema>

export const emptyForm: ItemFormInput = {
  name: '',
  category: 'top',
  subcategory: '',
  colors: [],
  pattern: 'solid',
  material: '',
  warmth: 3,
  formality: 2,
  seasons: [],
  waterproof: false,
  status: 'available',
  brand: '',
  size: '',
  price: '',
  purchase_date: '',
  source_url: '',
}

const pick = <T extends readonly string[]>(list: T, v: unknown): T[number] | undefined =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T[number]) : undefined
const pickAll = <T extends readonly string[]>(list: T, v: unknown): T[number][] =>
  Array.isArray(v) ? v.filter((x): x is T[number] => (list as readonly string[]).includes(x)) : []
const str = (v: unknown) => (typeof v === 'string' ? v : '')
const int1to5 = (v: unknown, fallback: number) =>
  typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 5 ? v : fallback

/** Prefill from AI tags (stored as untyped JSON on the draft). Unknown values are dropped. */
export function formFromTags(tags: unknown): ItemFormInput {
  const t = (tags && typeof tags === 'object' ? tags : {}) as Record<string, unknown>
  return {
    ...emptyForm,
    name: str(t.name),
    category: pick(CATEGORIES, t.category) ?? emptyForm.category,
    subcategory: str(t.subcategory),
    colors: pickAll(COLORS, t.colors),
    pattern: pick(PATTERNS, t.pattern) ?? null,
    material: str(t.material),
    warmth: int1to5(t.warmth, emptyForm.warmth),
    formality: int1to5(t.formality, emptyForm.formality),
    seasons: pickAll(SEASONS, t.seasons),
    waterproof: t.waterproof === true,
    brand: str(t.brand),
  }
}

/**
 * Prefill for a draft: AI tags, plus what a product page said (URL imports). The page wins
 * for price, link and (if the AI saw no logo) brand; the AI wins for everything visual.
 */
export function formFromDraft(draft: { tags: unknown; source_url: string | null; source: unknown }): ItemFormInput {
  const form = formFromTags(draft.tags)
  const src = (draft.source && typeof draft.source === 'object' ? draft.source : {}) as Record<string, unknown>
  const price = typeof src.price === 'number' && src.price > 0 ? String(src.price) : ''
  return {
    ...form,
    name: form.name || str(src.name),
    brand: str(src.brand) || form.brand,
    price: price || form.price,
    source_url: draft.source_url ?? form.source_url,
  }
}

export function formFromItem(item: Item): ItemFormInput {
  return {
    name: item.name ?? '',
    category: pick(CATEGORIES, item.category) ?? emptyForm.category,
    subcategory: item.subcategory ?? '',
    colors: pickAll(COLORS, item.colors),
    pattern: pick(PATTERNS, item.pattern) ?? null,
    material: item.material ?? '',
    warmth: item.warmth,
    formality: item.formality,
    seasons: pickAll(SEASONS, item.seasons),
    waterproof: item.waterproof,
    status: item.status,
    brand: item.brand ?? '',
    size: item.size ?? '',
    price: item.price == null ? '' : String(item.price),
    purchase_date: item.purchase_date ?? '',
    source_url: item.source_url ?? '',
  }
}

/** Validated form values as columns for insert / update. */
export function formToRow(values: ItemFormOutput): Omit<ItemInsert, 'id' | 'user_id'> {
  return { ...values }
}
