// Tag one intake draft with the configured AI provider and save the result on the draft.
// Used by tag-item (photo intake, retries) and import-url.
import { buildTagUserPrompt } from './ai/prompts.ts'
import { getProvider, type ImageInput, type ItemTags, type ProductHints, recentCorrections } from './ai/index.ts'
import { logAICall } from './ai/log.ts'
import { encodeBase64, type SupabaseClient } from './deps.ts'
import { HttpError } from './http.ts'

const MEDIA_TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const

async function loadImage(db: SupabaseClient, bucket: string, path: string): Promise<ImageInput> {
  const { data, error } = await db.storage.from(bucket).download(path)
  if (error || !data) throw new HttpError(404, `Could not read ${bucket}/${path}: ${error?.message ?? 'missing'}`)
  const ext = path.split('.').pop()?.toLowerCase() as keyof typeof MEDIA_TYPES
  const mediaType = MEDIA_TYPES[ext]
  if (!mediaType) throw new HttpError(400, `Unsupported image type: ${path}`)
  return { data: encodeBase64(new Uint8Array(await data.arrayBuffer())), mediaType }
}

function productHints(source: unknown): ProductHints | undefined {
  if (!source || typeof source !== 'object') return undefined
  const s = source as Record<string, unknown>
  const str = (k: string) => (typeof s[k] === 'string' ? (s[k] as string) : null)
  return { name: str('name'), brand: str('brand'), color: str('color'), material: str('material'), description: str('description') }
}

export type TagOutcome = { status: 'ready'; tags: ItemTags } | { status: 'error'; error: string }

/** db must act as the user (RLS); admin is only used to write ai_log. Never throws for AI errors. */
export async function tagDraft(db: SupabaseClient, admin: SupabaseClient, userId: string, draftId: string): Promise<TagOutcome> {
  const { data: draft, error: draftError } = await db
    .from('intake_drafts')
    .select('id, photo_path, cutout_path, source')
    .eq('id', draftId)
    .maybeSingle()
  if (draftError) throw new Error(draftError.message)
  if (!draft) throw new HttpError(404, 'Draft not found')

  await db.from('intake_drafts').update({ status: 'tagging', error: null }).eq('id', draftId)

  const provider = getProvider()
  const product = productHints(draft.source)
  const started = Date.now()
  let corrections: ReturnType<typeof recentCorrections> = []
  const prompt = () => buildTagUserPrompt({ hasCutout: Boolean(draft.cutout_path), corrections, product })

  try {
    const [photo, cutout, recent] = await Promise.all([
      loadImage(db, 'originals', draft.photo_path),
      draft.cutout_path ? loadImage(db, 'cutouts', draft.cutout_path) : Promise.resolve(undefined),
      db
        .from('items')
        .select('name, category, subcategory, colors, pattern, material, warmth, formality, seasons, waterproof, ai_raw')
        .not('ai_raw', 'is', null)
        .order('created_at', { ascending: false })
        .limit(30),
    ])
    corrections = recentCorrections(recent.data ?? [])

    const result = await provider.tagItem({ photo, cutout, corrections, product })
    await logAICall(admin, {
      userId,
      fn: 'tag-item',
      provider: provider.name,
      model: result.model,
      durationMs: Date.now() - started,
      request: { draft_id: draftId, prompt: prompt() },
      result,
    })

    const { error } = await db
      .from('intake_drafts')
      .update({ status: 'ready', tags: result.value, ai_meta: { provider: result.provider, model: result.model } })
      .eq('id', draftId)
    if (error) throw new Error(error.message)
    return { status: 'ready', tags: result.value }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    await logAICall(admin, {
      userId,
      fn: 'tag-item',
      provider: provider.name,
      model: Deno.env.get('AI_MODEL_FAST') ?? 'unknown',
      durationMs: Date.now() - started,
      request: { draft_id: draftId, prompt: prompt() },
      error: { message, raw: err && typeof err === 'object' && 'raw' in err ? err.raw : undefined },
    })
    await db.from('intake_drafts').update({ status: 'error', error: message }).eq('id', draftId)
    return { status: 'error', error: message }
  }
}
