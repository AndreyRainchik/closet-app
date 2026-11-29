import type { ItemTags } from './schemas.ts'
import type { TagCorrection } from './types.ts'

/** Fields the user can correct that are worth teaching back to the model. */
const TEACHABLE: (keyof ItemTags)[] = [
  'category', 'subcategory', 'colors', 'pattern', 'material', 'warmth', 'formality', 'seasons', 'waterproof',
]

type SavedItem = Partial<Record<keyof ItemTags, unknown>> & { ai_raw: unknown }

function same(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    const sa = [...a].sort()
    const sb = [...b].sort()
    return sa.length === sb.length && sa.every((v, i) => v === sb[i])
  }
  if (typeof a === 'string' && typeof b === 'string') return a.trim().toLowerCase() === b.trim().toLowerCase()
  return (a ?? null) === (b ?? null)
}

function aiTagsOf(item: SavedItem): Partial<ItemTags> | null {
  const raw = item.ai_raw
  if (raw && typeof raw === 'object' && 'tags' in raw && raw.tags && typeof raw.tags === 'object') {
    return raw.tags as Partial<ItemTags>
  }
  return null
}

/** What the user changed from the AI's tags on one saved item, or null if nothing / no AI tags. */
export function correctionFor(item: SavedItem): TagCorrection | null {
  const ai = aiTagsOf(item)
  if (!ai) return null
  const changes = TEACHABLE.filter((f) => f in ai && !same(ai[f], item[f])).map((field) => ({
    field,
    ai: ai[field],
    user: item[field] ?? null,
  }))
  if (changes.length === 0) return null
  const subject = String(item.name ?? item.subcategory ?? ai.name ?? 'item')
  return { subject, changes }
}

/** The most recent corrections, newest first (items must already be sorted newest first). */
export function recentCorrections(items: SavedItem[], limit = 5): TagCorrection[] {
  const out: TagCorrection[] = []
  for (const item of items) {
    const c = correctionFor(item)
    if (c) out.push(c)
    if (out.length >= limit) break
  }
  return out
}
