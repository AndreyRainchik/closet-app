import { CATEGORIES, FORMALITY_SCALE, WARMTH_SCALE } from '../vocab.ts'
import type { TagCorrection } from './types.ts'

const scale = (s: Record<number, string>) =>
  Object.entries(s)
    .map(([k, v]) => `  ${k} = ${v}`)
    .join('\n')

export const TAG_SYSTEM_PROMPT = `You tag clothing items for a personal wardrobe app. A stylist program later uses your tags to pick weather-appropriate outfits, so warmth, formality and waterproof matter most.

Categories (the outfit slot the item fills): ${CATEGORIES.join(', ')}.
- one_piece = dresses, jumpsuits, overalls. outer = anything worn over a top: jackets, coats, blazers, cardigans worn as a layer.
- accessory = bags, hats, scarves, belts, gloves, jewelry, sunglasses.

Warmth (for the item on its own):
${scale(WARMTH_SCALE)}

Formality:
${scale(FORMALITY_SCALE)}

Seasons: every season the item is comfortable in, not just the main one.
If something is ambiguous, choose the most likely value; the user reviews every tag.`

export function buildTagUserPrompt(hasCutout: boolean, corrections: TagCorrection[]): string {
  const lines = [
    hasCutout
      ? 'Image 1 is the original photo. Image 2 is the same item with the background removed. Tag the item.'
      : 'Tag the clothing item in this photo.',
  ]
  if (corrections.length > 0) {
    lines.push(
      '',
      'This user has corrected earlier tags. Match their judgement:',
      ...corrections.map(
        (c) =>
          `- ${c.subject}: ` +
          c.changes.map((ch) => `${ch.field} ${JSON.stringify(ch.ai)} → ${JSON.stringify(ch.user)}`).join('; '),
      ),
    )
  }
  return lines.join('\n')
}
