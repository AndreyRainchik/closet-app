// Private photos are served through signed URLs. To let the browser and service worker cache
// them, each photo keeps the *same* signed URL for days (instead of a fresh token per screen):
// URLs are cached per path, persisted across restarts, and requested in batches.
import { useEffect, useSyncExternalStore } from 'react'
import { type PhotoBucket, supabase } from './supabase'

const TTL_SECONDS = 7 * 24 * 60 * 60
/** Re-sign when less than this much life is left. */
const REFRESH_MS = 24 * 60 * 60 * 1000
const STORAGE_KEY = 'signed-urls-v1'
const BATCH = 100

type Entry = { url: string; expires: number }

const cache = new Map<string, Entry>(load())
const pending = new Map<PhotoBucket, Set<string>>()
const inFlight = new Set<string>()
const listeners = new Set<() => void>()
let version = 0
let flushTimer: ReturnType<typeof setTimeout> | null = null
let persistTimer: ReturnType<typeof setTimeout> | null = null

const key = (bucket: PhotoBucket, path: string) => `${bucket}/${path}`

function load(): [string, Entry][] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, Entry>
    const now = Date.now()
    return Object.entries(raw).filter(([, e]) => e && typeof e.url === 'string' && e.expires > now)
  } catch {
    return []
  }
}

function persistSoon() {
  persistTimer ??= setTimeout(() => {
    persistTimer = null
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(cache)))
    } catch {
      // Storage full or unavailable: URLs still work for this session.
    }
  }, 500)
}

function emit() {
  version++
  for (const l of listeners) l()
}

function fresh(e: Entry | undefined): boolean {
  return Boolean(e && e.expires - Date.now() > REFRESH_MS)
}

async function flush() {
  flushTimer = null
  const work = [...pending.entries()]
  pending.clear()
  await Promise.all(
    work.flatMap(([bucket, paths]) => {
      const list = [...paths]
      const chunks: string[][] = []
      for (let i = 0; i < list.length; i += BATCH) chunks.push(list.slice(i, i + BATCH))
      return chunks.map(async (chunk) => {
        const { data, error } = await supabase.storage.from(bucket).createSignedUrls(chunk, TTL_SECONDS)
        const expires = Date.now() + TTL_SECONDS * 1000 - 60_000
        if (!error) for (const row of data) if (row.path && row.signedUrl) cache.set(key(bucket, row.path), { url: row.signedUrl, expires })
        for (const p of chunk) inFlight.delete(key(bucket, p))
      })
    }),
  )
  persistSoon()
  emit()
}

function request(bucket: PhotoBucket, paths: string[]) {
  let added = false
  for (const p of paths) {
    const k = key(bucket, p)
    if (fresh(cache.get(k)) || inFlight.has(k)) continue
    inFlight.add(k)
    let set = pending.get(bucket)
    if (!set) pending.set(bucket, (set = new Set()))
    set.add(p)
    added = true
  }
  if (added) flushTimer ??= setTimeout(() => void flush(), 0)
}

/** A signed URL for one photo (cached), for code outside React. */
export async function signedUrl(bucket: PhotoBucket, path: string): Promise<string> {
  const hit = cache.get(key(bucket, path))
  if (fresh(hit)) return hit!.url
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, TTL_SECONDS)
  if (error) throw new Error(error.message)
  cache.set(key(bucket, path), { url: data.signedUrl, expires: Date.now() + TTL_SECONDS * 1000 - 60_000 })
  persistSoon()
  emit()
  return data.signedUrl
}

/** Forget all signed URLs (on sign-out: they belong to that user). */
export function clearSignedUrls() {
  cache.clear()
  localStorage.removeItem(STORAGE_KEY)
  emit()
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** Signed URLs for many private photos, keyed by path. Missing ones appear once signed. */
export function useSignedUrls(bucket: PhotoBucket, paths: (string | null | undefined)[]): Record<string, string> {
  // Re-render when any link is signed (the cache lives outside React).
  useSyncExternalStore(subscribe, () => version)
  const joined = [...new Set(paths.filter((p): p is string => Boolean(p)))].join('\n')
  // Only when the photos change: links last days, and a failed request must not retry in a loop.
  useEffect(() => request(bucket, joined ? joined.split('\n') : []), [bucket, joined])
  const out: Record<string, string> = {}
  for (const p of joined ? joined.split('\n') : []) {
    const e = cache.get(key(bucket, p))
    if (e) out[p] = e.url
  }
  return out
}

type HasPhotos = { id: string; photo_url: string | null; cutout_url: string | null; thumb_path?: string | null }

/**
 * Display URLs for items. 'thumb' (grids, outfits, Today) uses the small JPEG when there is one;
 * 'full' (item page) uses the cutout. Both fall back to the cutout, then the original photo.
 */
export function useItemImages(items: HasPhotos[], size: 'thumb' | 'full' = 'thumb') {
  const wantsThumb = (i: HasPhotos) => size === 'thumb' && Boolean(i.thumb_path)
  const thumbs = useSignedUrls('thumbs', items.filter(wantsThumb).map((i) => i.thumb_path))
  const cutouts = useSignedUrls('cutouts', items.filter((i) => !wantsThumb(i)).map((i) => i.cutout_url))
  const originals = useSignedUrls('originals', items.filter((i) => !wantsThumb(i) && !i.cutout_url).map((i) => i.photo_url))
  const map: Record<string, string | undefined> = {}
  for (const i of items) {
    map[i.id] = wantsThumb(i)
      ? thumbs[i.thumb_path!]
      : i.cutout_url
        ? cutouts[i.cutout_url]
        : i.photo_url
          ? originals[i.photo_url]
          : undefined
  }
  return map
}

/** Delete an item's or draft's files from all buckets. Missing files are ignored. */
export async function removePhotos(photoPath: string | null, cutoutPath: string | null, thumbPath?: string | null) {
  await Promise.all([
    photoPath ? supabase.storage.from('originals').remove([photoPath]) : null,
    cutoutPath ? supabase.storage.from('cutouts').remove([cutoutPath]) : null,
    thumbPath ? supabase.storage.from('thumbs').remove([thumbPath]) : null,
  ])
}

/** Uploads keep their path for life, so let browsers and the CDN cache them for a year. */
export const IMMUTABLE_CACHE = '31536000'
