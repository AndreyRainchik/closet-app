import type { ItemTags, RankResponse } from './schemas.ts'

export type ImageInput = { data: string; mediaType: 'image/jpeg' | 'image/png' | 'image/webp' }

/** A past AI tag the user corrected, used as a few-shot hint. */
export type TagCorrection = {
  subject: string
  changes: { field: keyof ItemTags; ai: unknown; user: unknown }[]
}

/** Details read from a product page (URL import). Untrusted web text: hints only. */
export type ProductHints = {
  name: string | null
  brand: string | null
  color: string | null
  material: string | null
  description: string | null
}

export type TagItemInput = {
  /** The original photo (or the product image for URL imports). */
  photo: ImageInput
  /** Background-removed cutout of the item, if available. */
  cutout?: ImageInput
  corrections: TagCorrection[]
  product?: ProductHints
}

/** Every provider call returns this, so the caller can log tokens and the raw response. */
export type AIResult<T> = {
  value: T
  provider: string
  model: string
  usage: { inputTokens: number | null; outputTokens: number | null }
  raw: unknown
}

/** Text-only ranking input: code has already applied every hard rule. */
export type RankInput = {
  /** One line describing today's forecast. */
  weather: string
  /** "C1: top Navy crewneck (wool, warmth 4, formality 3) · bottom …" */
  candidates: { id: string; text: string }[]
  /** Recent days' feedback, newest first. */
  feedback: string[]
  styleNotes: string | null
  dailyFormality: number
}

export interface AIProvider {
  readonly name: string
  tagItem(input: TagItemInput): Promise<AIResult<ItemTags>>
  /** Raw model ranking; callers must run validateRanking() on it. */
  rankOutfits(input: RankInput): Promise<AIResult<RankResponse>>
  // planTrip(input: TripInput): Promise<AIResult<TripPlan>>           — M3
}

/** Thrown when a provider answers without a usable result (refusal, truncation, bad JSON). */
export class AIResponseError extends Error {
  constructor(message: string, readonly raw: unknown) {
    super(message)
    this.name = 'AIResponseError'
  }
}
