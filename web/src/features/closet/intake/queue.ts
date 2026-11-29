// Batch intake queue. Lives at module level so processing continues while you move
// around the app. Background removal runs one photo at a time (CPU/memory heavy on a
// phone); tagging runs server-side in the background as soon as each upload lands.
import { useSyncExternalStore } from 'react'
import { removeBackground } from '../../../lib/bgremoval'
import { canvasToBlob, decodeImage, drawScaled, makeThumbnail, trimTransparent } from '../../../lib/image'
import { IMMUTABLE_CACHE } from '../../../lib/photos'
import { queryClient } from '../../../lib/queryClient'
import { photoPath, supabase } from '../../../lib/supabase'
import { keys, tagDraft } from '../api'

export type JobStatus = 'queued' | 'preparing' | 'removing-bg' | 'uploading' | 'tagging' | 'done' | 'error'

export type Job = {
  id: string
  name: string
  previewUrl: string
  status: JobStatus
  detail?: string
  error?: string
}

const ORIGINAL_MAX = 1600
const BG_INPUT_MAX = 1024

let jobs: Job[] = []
const files = new Map<string, File>()
const listeners = new Set<() => void>()
let running = false
let userId: string | null = null

function emit() {
  jobs = [...jobs]
  for (const l of listeners) l()
}

function update(id: string, patch: Partial<Job>) {
  jobs = jobs.map((j) => (j.id === id ? { ...j, ...patch } : j))
  emit()
}

export function useIntakeJobs(): Job[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => jobs,
  )
}

export function isBusy(): boolean {
  return jobs.some((j) => j.status === 'queued' || j.status === 'preparing' || j.status === 'removing-bg' || j.status === 'uploading')
}

export function addFiles(list: FileList | File[], owner: string) {
  userId = owner
  for (const file of Array.from(list)) {
    const id = crypto.randomUUID()
    files.set(id, file)
    jobs.push({ id, name: file.name, previewUrl: URL.createObjectURL(file), status: 'queued' })
  }
  emit()
  void pump()
}

export function clearFinished() {
  for (const j of jobs) if (j.status === 'done' || j.status === 'error') URL.revokeObjectURL(j.previewUrl)
  jobs = jobs.filter((j) => j.status !== 'done' && j.status !== 'error')
  emit()
}

async function pump() {
  if (running) return
  running = true
  try {
    let next: Job | undefined
    while ((next = jobs.find((j) => j.status === 'queued'))) {
      await processJob(next.id)
    }
  } finally {
    running = false
  }
}

async function makeCutout(bitmap: ImageBitmap, id: string): Promise<Blob | null> {
  try {
    const input = await canvasToBlob(drawScaled(bitmap, BG_INPUT_MAX), 'image/png')
    const removed = await removeBackground(input, (p) =>
      update(id, { detail: p.phase === 'downloading' ? `Downloading model ${Math.round(p.fraction * 100)}%` : 'Removing background' }),
    )
    return await trimTransparent(removed)
  } catch (err) {
    // Not fatal: the item is still saved and tagged from the original photo.
    console.warn('Background removal failed', err)
    return null
  }
}

async function processJob(id: string) {
  const file = files.get(id)
  if (!file || !userId) return update(id, { status: 'error', error: 'Lost the file; add it again.' })
  try {
    update(id, { status: 'preparing', detail: undefined })
    const bitmap = await decodeImage(file)
    const original = await canvasToBlob(drawScaled(bitmap, ORIGINAL_MAX), 'image/jpeg', 0.85)

    update(id, { status: 'removing-bg', detail: 'Removing background' })
    const cutout = await makeCutout(bitmap, id)
    bitmap.close()

    update(id, { status: 'uploading', detail: undefined })
    const thumb = await makeThumbnail(cutout ?? original)
    const photo = photoPath(userId, id, 'jpg')
    const cut = cutout ? photoPath(userId, id, 'png') : null
    const thumbPath = photoPath(userId, id, 'jpg')
    const opts = (contentType: string) => ({ contentType, upsert: true, cacheControl: IMMUTABLE_CACHE })
    const uploads = [
      supabase.storage.from('originals').upload(photo, original, opts('image/jpeg')),
      supabase.storage.from('thumbs').upload(thumbPath, thumb, opts('image/jpeg')),
    ]
    if (cutout && cut) uploads.push(supabase.storage.from('cutouts').upload(cut, cutout, opts('image/png')))
    for (const r of await Promise.all(uploads)) if (r.error) throw new Error(r.error.message)

    const { error } = await supabase.from('intake_drafts').insert({ id, photo_path: photo, cutout_path: cut, thumb_path: thumbPath })
    if (error) throw new Error(error.message)
    files.delete(id)

    update(id, { status: 'tagging', detail: cutout ? undefined : 'No cutout; using the original photo' })
    void queryClient.invalidateQueries({ queryKey: keys.drafts })
    void tagDraft(id).finally(() => {
      update(id, { status: 'done' })
      void queryClient.invalidateQueries({ queryKey: keys.drafts })
    })
  } catch (err) {
    update(id, { status: 'error', error: err instanceof Error ? err.message : String(err) })
  }
}

// Warn before closing the app with photos still waiting to upload.
window.addEventListener('beforeunload', (e) => {
  if (isBusy()) e.preventDefault()
})
