// POST { draft_id } → tags the draft's photo with the configured AI provider.
// Saves the tags on the draft (status 'ready') for the user to review; never creates an item.
import { buildTagUserPrompt } from '../_shared/ai/prompts.ts'
import { getProvider, type ImageInput, recentCorrections } from '../_shared/ai/index.ts'
import { logAICall } from '../_shared/ai/log.ts'
import { encodeBase64, type SupabaseClient, z } from '../_shared/deps.ts'
import { HttpError, json, serve } from '../_shared/http.ts'
import { adminClient, userClient } from '../_shared/supabase.ts'

const Body = z.object({ draft_id: z.uuid() })

const MEDIA_TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const

async function loadImage(db: SupabaseClient, bucket: string, path: string): Promise<ImageInput> {
  const { data, error } = await db.storage.from(bucket).download(path)
  if (error || !data) throw new HttpError(404, `Could not read ${bucket}/${path}: ${error?.message ?? 'missing'}`)
  const ext = path.split('.').pop()?.toLowerCase() as keyof typeof MEDIA_TYPES
  const mediaType = MEDIA_TYPES[ext]
  if (!mediaType) throw new HttpError(400, `Unsupported image type: ${path}`)
  return { data: encodeBase64(new Uint8Array(await data.arrayBuffer())), mediaType }
}

serve(async (req) => {
  if (req.method !== 'POST') throw new HttpError(405, 'POST only')
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) throw new HttpError(400, 'Body must be { draft_id: uuid }')
  const draftId = parsed.data.draft_id

  const { db, userId } = await userClient(req)

  // RLS: only the owner's draft is visible.
  const { data: draft, error: draftError } = await db
    .from('intake_drafts')
    .select('id, photo_path, cutout_path')
    .eq('id', draftId)
    .maybeSingle()
  if (draftError) throw new Error(draftError.message)
  if (!draft) throw new HttpError(404, 'Draft not found')

  await db.from('intake_drafts').update({ status: 'tagging', error: null }).eq('id', draftId)

  const provider = getProvider()
  const admin = adminClient()
  const started = Date.now()
  let corrections: ReturnType<typeof recentCorrections> = []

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

    const result = await provider.tagItem({ photo, cutout, corrections })

    await logAICall(admin, {
      userId,
      fn: 'tag-item',
      provider: provider.name,
      model: result.model,
      durationMs: Date.now() - started,
      request: { draft_id: draftId, prompt: buildTagUserPrompt(Boolean(cutout), corrections) },
      result,
    })

    const { error } = await db
      .from('intake_drafts')
      .update({ status: 'ready', tags: result.value, ai_meta: { provider: result.provider, model: result.model } })
      .eq('id', draftId)
    if (error) throw new Error(error.message)

    return json({ status: 'ready', tags: result.value })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    await logAICall(admin, {
      userId,
      fn: 'tag-item',
      provider: provider.name,
      model: Deno.env.get('AI_MODEL_FAST') ?? 'unknown',
      durationMs: Date.now() - started,
      request: { draft_id: draftId, prompt: buildTagUserPrompt(Boolean(draft.cutout_path), corrections) },
      error: { message, raw: err && typeof err === 'object' && 'raw' in err ? err.raw : undefined },
    })
    await db.from('intake_drafts').update({ status: 'error', error: message }).eq('id', draftId)
    if (err instanceof HttpError) throw err
    return json({ status: 'error', error: message }, 502)
  }
})
