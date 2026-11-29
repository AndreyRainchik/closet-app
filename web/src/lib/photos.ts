import { useQuery } from '@tanstack/react-query'
import { type PhotoBucket, supabase } from './supabase'

const TTL_SECONDS = 60 * 60

/** Signed URLs for many private photos in one request, refreshed before they expire. */
export function useSignedUrls(bucket: PhotoBucket, paths: (string | null | undefined)[]) {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))].sort()
  const { data } = useQuery({
    queryKey: ['signed-urls', bucket, unique],
    enabled: unique.length > 0,
    staleTime: (TTL_SECONDS - 600) * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(bucket).createSignedUrls(unique, TTL_SECONDS)
      if (error) throw new Error(error.message)
      const map: Record<string, string> = {}
      for (const row of data) if (row.path && row.signedUrl) map[row.path] = row.signedUrl
      return map
    },
  })
  return data ?? {}
}

type HasPhotos = { photo_url: string | null; cutout_url: string | null }

/** Signed display URLs for items: the cutout when there is one, else the original photo. */
export function useItemImages(items: (HasPhotos & { id: string })[]) {
  const cutouts = useSignedUrls('cutouts', items.map((i) => i.cutout_url))
  const originals = useSignedUrls('originals', items.filter((i) => !i.cutout_url).map((i) => i.photo_url))
  const map: Record<string, string | undefined> = {}
  for (const i of items) {
    map[i.id] = i.cutout_url ? cutouts[i.cutout_url] : i.photo_url ? originals[i.photo_url] : undefined
  }
  return map
}

/** Delete an item's or draft's files from both buckets. Missing files are ignored. */
export async function removePhotos(photoPath: string | null, cutoutPath: string | null) {
  await Promise.all([
    photoPath ? supabase.storage.from('originals').remove([photoPath]) : null,
    cutoutPath ? supabase.storage.from('cutouts').remove([cutoutPath]) : null,
  ])
}
