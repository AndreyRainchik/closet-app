// Make thumbnails for items that don't have one (items added before thumbnails existed, and
// URL imports, which are created server-side). Runs quietly in the background, one at a time.
import { makeThumbnail } from './image'
import { IMMUTABLE_CACHE, signedUrl } from './photos'
import { queryClient } from './queryClient'
import { photoPath, supabase } from './supabase'

let running: Promise<number> | null = null

/** Returns how many thumbnails were made. Safe to call repeatedly: runs are never concurrent. */
export function backfillThumbnails(): Promise<number> {
  running ??= run().finally(() => {
    running = null
  })
  return running
}

async function run(): Promise<number> {
  const { data: auth } = await supabase.auth.getUser()
  const userId = auth.user?.id
  if (!userId) return 0
  const { data: items, error } = await supabase
    .from('items')
    .select('id, photo_url, cutout_url')
    .is('thumb_path', null)
  if (error || !items?.length) return 0

  let made = 0
  let failures = 0
  for (const item of items) {
    if (failures >= 3) break // offline or something systematic; try again next session
    try {
      const source = item.cutout_url
        ? await signedUrl('cutouts', item.cutout_url)
        : item.photo_url
          ? await signedUrl('originals', item.photo_url)
          : null
      if (!source) continue
      const res = await fetch(source)
      if (!res.ok) throw new Error(`download ${res.status}`)
      const thumb = await makeThumbnail(await res.blob())
      const path = photoPath(userId, item.id, 'jpg')
      const up = await supabase.storage
        .from('thumbs')
        .upload(path, thumb, { contentType: 'image/jpeg', upsert: true, cacheControl: IMMUTABLE_CACHE })
      if (up.error) throw new Error(up.error.message)
      const { error: updErr } = await supabase.from('items').update({ thumb_path: path }).eq('id', item.id)
      if (updErr) throw new Error(updErr.message)
      made++
      // Let the grid switch to thumbnails in batches rather than all at the end.
      if (made % 10 === 0) void queryClient.invalidateQueries({ queryKey: ['items'] })
    } catch (err) {
      failures++
      console.warn('thumbnail backfill failed for', item.id, err)
    }
  }
  if (made > 0) void queryClient.invalidateQueries({ queryKey: ['items'] })
  return made
}
