// Tag vocabulary shared by edge functions (Deno) and the web app (Vite).
// No imports: both runtimes load this file directly.
// Keep in sync with the check constraints in supabase/migrations/20261129000000_intake_and_ai_log.sql.

/** Item category; doubles as the outfit slot the item fills. */
export const CATEGORIES = ['top', 'bottom', 'one_piece', 'outer', 'shoes', 'accessory'] as const
export type Category = (typeof CATEGORIES)[number]

export const CATEGORY_LABELS: Record<Category, string> = {
  top: 'Top',
  bottom: 'Bottom',
  one_piece: 'One-piece',
  outer: 'Outerwear',
  shoes: 'Shoes',
  accessory: 'Accessory',
}

export const COLORS = [
  'black', 'white', 'gray', 'cream', 'beige', 'brown', 'navy', 'blue', 'light_blue', 'teal',
  'green', 'olive', 'yellow', 'orange', 'red', 'burgundy', 'pink', 'purple', 'gold', 'silver',
  'multicolor',
] as const
export type Color = (typeof COLORS)[number]

/** Swatch colors for the UI. */
export const COLOR_HEX: Record<Color, string> = {
  black: '#111111', white: '#ffffff', gray: '#9ca3af', cream: '#f5f0e1', beige: '#d6c3a1',
  brown: '#7c4a2d', navy: '#1e2a4a', blue: '#2563eb', light_blue: '#93c5fd', teal: '#0f766e',
  green: '#15803d', olive: '#6b7136', yellow: '#facc15', orange: '#f97316', red: '#dc2626',
  burgundy: '#7f1d1d', pink: '#f9a8d4', purple: '#7e22ce', gold: '#c9a227', silver: '#c0c0c0',
  multicolor: 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)',
}

export const PATTERNS = [
  'solid', 'striped', 'plaid', 'checked', 'floral', 'polka_dot', 'graphic', 'print',
  'animal', 'camo', 'colorblock', 'other',
] as const
export type Pattern = (typeof PATTERNS)[number]

export const SEASONS = ['spring', 'summer', 'fall', 'winter'] as const
export type Season = (typeof SEASONS)[number]

/** Warmth 1–5, as the stylist reads it against the forecast. */
export const WARMTH_SCALE = {
  1: 'Very light: tank, linen shirt, shorts, sandals',
  2: 'Light: t-shirt, chinos, sneakers',
  3: 'Medium: long-sleeve, light sweater, jeans, light jacket',
  4: 'Warm: heavy knit, fleece, wool trousers, boots',
  5: 'Very warm: down parka, insulated boots, thermal layers',
} as const

export const FORMALITY_SCALE = {
  1: 'Lounge / athletic',
  2: 'Casual',
  3: 'Smart casual',
  4: 'Business',
  5: 'Formal',
} as const

export function label(value: string): string {
  const s = value.replaceAll('_', ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}
