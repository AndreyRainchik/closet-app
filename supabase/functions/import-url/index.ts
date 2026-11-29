// POST { url } → reads a product page, saves its product image as an intake draft, and tags it
// (page details passed to the model as hints). The draft lands in the review queue like a photo.
// Errors come back as { error, fallback: true } when saving the image and adding it as a photo
// is the way forward.
import { z } from '../_shared/deps.ts'
import { HttpError, json, serve } from '../_shared/http.ts'
import { extractProduct } from '../_shared/product.ts'
import { FetchError, safeFetch, sniffImage } from '../_shared/safeFetch.ts'
import { adminClient, userClient } from '../_shared/supabase.ts'
import { tagDraft } from '../_shared/tagging.ts'

const Body = z.object({ url: z.url({ protocol: /^https?$/ }) })
const MAX_HTML = 4 * 1024 * 1024
const MAX_IMAGE = 10 * 1024 * 1024
const MAX_IMAGE_TRIES = 3

const fallback = (error: string, status = 422) => json({ error, fallback: true }, status)

serve(async (req) => {
  if (req.method !== 'POST') throw new HttpError(405, 'POST only')
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) throw new HttpError(400, 'Paste a full link starting with https://')
  const { db, userId } = await userClient(req)

  // 1. Page → product details.
  let page
  try {
    page = await safeFetch(parsed.data.url, {
      accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
      maxBytes: MAX_HTML,
    })
  } catch (e) {
    if (e instanceof FetchError) return fallback(e.message)
    throw e
  }
  const product = extractProduct(new TextDecoder().decode(page.body), page.url)
  if (product.images.length === 0) return fallback('No product image found on that page')

  // 2. First usable image (JPEG / PNG / WebP; ask CDNs not to send AVIF).
  let image: { body: Uint8Array; ext: string; mediaType: string } | null = null
  let lastError = 'Could not download the product image'
  for (const src of product.images.slice(0, MAX_IMAGE_TRIES)) {
    try {
      const res = await safeFetch(src, { accept: 'image/webp,image/jpeg,image/png;q=0.9', maxBytes: MAX_IMAGE })
      const kind = sniffImage(res.body)
      if (kind) {
        image = { body: res.body, ...kind }
        break
      }
      lastError = 'The product image is in a format the app can’t use (e.g. AVIF)'
    } catch (e) {
      if (!(e instanceof FetchError)) throw e
      lastError = `Product image: ${e.message}`
    }
  }
  if (!image) return fallback(lastError)

  // 3. Store it and create the draft (as the user: storage + table RLS apply).
  const draftId = crypto.randomUUID()
  const photoPath = `${userId}/${draftId}.${image.ext}`
  const upload = await db.storage.from('originals').upload(photoPath, image.body, { contentType: image.mediaType })
  if (upload.error) throw new Error(upload.error.message)

  const { error } = await db.from('intake_drafts').insert({
    id: draftId,
    photo_path: photoPath,
    cutout_path: null,
    source_url: page.url,
    source: product,
  })
  if (error) {
    await db.storage.from('originals').remove([photoPath])
    throw new Error(error.message)
  }

  // 4. Tag it now; on failure the draft shows Retry in the review queue.
  const outcome = await tagDraft(db, adminClient(), userId, draftId)
  return json({ draft_id: draftId, ...outcome, product: { name: product.name, brand: product.brand } })
})
