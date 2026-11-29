// Hard weather rules: which items can go in which slot today. Code applies these; the LLM
// only chooses among combinations that already pass them.
import type { Season } from './dates.ts'
import type { DayWeather } from './weather.ts'

export type Slot = 'top' | 'bottom' | 'one_piece' | 'outer' | 'shoes'

export type StylistItem = {
  id: string
  name: string | null
  category: string
  subcategory: string | null
  colors: string[]
  pattern: string | null
  material: string | null
  warmth: number
  formality: number
  seasons: string[]
  waterproof: boolean
  status: string
}

/** Rain chance (%) at which a waterproof layer becomes required. */
export const RAIN_THRESHOLD = 50
/** Below this "feels like" low (°C, after offset) an outer layer is required. */
export const OUTER_BELOW_C = 16
/** Wind (km/h) above which the outer layer is chosen as if it were colder. */
export const WINDY_KMH = 25
/** Each warmth_offset step shifts the felt temperature by this many °C. */
export const OFFSET_STEP_C = 3
/** Outer warmth target (≈ 10.5 °C felt) from which only coats (warmth ≥ 4) count as the outer layer. */
export const COAT_TARGET = 3.75
/** Tops / one-pieces worn within this many days are left out. */
export const TOP_REST_DAYS = 3

/** Ideal item warmth (1–5) for a felt temperature: 27°C → 1, 21 → 2, 15 → 3, 9 → 4, 3°C → 5. */
export function warmthFor(feelsC: number): number {
  return Math.min(5, Math.max(1, 1 + (27 - feelsC) / 6))
}

export type DayPlan = {
  /** Felt temperatures after the user's warmth offset. */
  feelsLow: number
  feelsHigh: number
  rain: boolean
  windy: boolean
  needsOuter: boolean
  /** Target warmth per slot. */
  target: Record<Slot, number>
  /** Allowed distance from target per slot. */
  tolerance: Record<Slot, number>
  /** Hard floor on item warmth per slot (optional: plans saved before it existed lack it). */
  minWarmth?: Partial<Record<Slot, number>>
  /** The outer layer is needed for cold, not just rain. */
  coldOuter?: boolean
  season: Season
}

/** Turn the forecast + user's offset into per-slot warmth targets. relax widens tolerances. */
export function planDay(w: DayWeather, warmthOffset: number, season: Season, relax = 0): DayPlan {
  // Positive offset = runs cold = dress as if it were colder.
  const shift = warmthOffset * OFFSET_STEP_C
  const feelsLow = w.feelsLow - shift
  const feelsHigh = w.feelsHigh - shift
  const mid = (feelsLow + feelsHigh) / 2
  const rain = w.precipProb >= RAIN_THRESHOLD
  const windy = w.windMax > WINDY_KMH
  const needsOuter = feelsLow < OUTER_BELOW_C || rain
  const outerFeels = feelsLow - (windy ? 3 : 0)
  const outerTarget = warmthFor(outerFeels)
  const coldOuter = needsOuter && outerFeels < OUTER_BELOW_C
  // relax 1–2 widen tolerances; 3+ is the last resort and accepts any warmth.
  const extra = relax >= 3 ? 5 : relax * 0.75
  // When it's properly cold (about 10°C / 50°F felt and below, outer target ≥ COAT_TARGET) the
  // outer layer has to be a coat: nothing lighter than warmth 4, so a wool blazer or a rain shell
  // doesn't count. Milder days keep light layers (shells, blazers) but score under-warm ones lower.
  const outerFloor =
    coldOuter && outerTarget >= COAT_TARGET && relax < 3 ? (relax >= 1 ? 3 : 4) : undefined
  return {
    feelsLow,
    feelsHigh,
    rain,
    windy,
    needsOuter,
    target: {
      // With an outer layer the top is for the warm part of the day (and indoors).
      top: warmthFor(needsOuter ? feelsHigh : mid),
      one_piece: warmthFor(needsOuter ? feelsHigh : mid),
      bottom: warmthFor(mid),
      shoes: warmthFor(mid),
      outer: outerTarget,
    },
    tolerance: {
      top: 1.25 + extra,
      one_piece: 1.25 + extra,
      bottom: 1.5 + extra,
      shoes: 1.75 + extra,
      // Rain shells are light: when it's warm and wet, any light waterproof layer will do.
      // Cold: wide on the warm side (the floor below does the real work).
      outer: (coldOuter ? 1.5 : rain ? 2 : 1.25) + extra,
    },
    minWarmth: outerFloor ? { outer: outerFloor } : {},
    coldOuter,
    season,
  }
}

/** Item warmth levels (whole numbers 1–5) that qualify for a slot, or null if none do. */
export function allowedWarmth(plan: DayPlan, slot: Slot): { min: number; max: number } | null {
  const min = Math.max(1, plan.minWarmth?.[slot] ?? 1, Math.ceil(plan.target[slot] - plan.tolerance[slot] - 1e-9))
  const max = Math.min(5, Math.floor(plan.target[slot] + plan.tolerance[slot] + 1e-9))
  return min <= max ? { min, max } : null
}

export function warmthFits(item: StylistItem, slot: Slot, plan: DayPlan): boolean {
  return Math.abs(item.warmth - plan.target[slot]) <= plan.tolerance[slot] && item.warmth >= (plan.minWarmth?.[slot] ?? 1)
}

/** Every rule an item must pass to fill a slot today. recentDays: days since last worn (undefined = not recently). */
export function itemAllowed(
  item: StylistItem,
  slot: Slot,
  plan: DayPlan,
  opts: { daysSinceWorn?: number; ignoreRecency?: boolean; requireWaterproofOuter?: boolean } = {},
): boolean {
  if (item.status !== 'available' || item.category !== slot) return false
  if (!warmthFits(item, slot, plan)) return false
  if (slot === 'outer' && opts.requireWaterproofOuter && !item.waterproof) return false
  if (
    !opts.ignoreRecency &&
    (slot === 'top' || slot === 'one_piece') &&
    opts.daysSinceWorn !== undefined &&
    opts.daysSinceWorn < TOP_REST_DAYS
  ) {
    return false
  }
  return true
}
