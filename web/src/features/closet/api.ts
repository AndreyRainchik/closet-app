import { FunctionsHttpError } from '@supabase/supabase-js'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { removePhotos } from '../../lib/photos'
import { backfillThumbnails } from '../../lib/thumbs'
import { type Item, type ItemUpdate, supabase, unwrap } from '../../lib/supabase'
import type { Database } from '../../lib/database.types'

export type Draft = Database['public']['Tables']['intake_drafts']['Row']

export const keys = {
  items: ['items'] as const,
  drafts: ['drafts'] as const,
  wearStats: (itemId: string) => ['wear-stats', itemId] as const,
}

export function useItems() {
  return useQuery({
    queryKey: keys.items,
    queryFn: async () => unwrap(await supabase.from('items').select('*').order('created_at', { ascending: false })),
  })
}

export function useItem(id: string | undefined) {
  const items = useItems()
  return { ...items, data: items.data?.find((i) => i.id === id) }
}

export function useUpdateItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: ItemUpdate }) =>
      unwrap(await supabase.from('items').update(patch).eq('id', id).select().single()),
    onSuccess: (updated) => {
      qc.setQueryData<Item[]>(keys.items, (old) => old?.map((i) => (i.id === updated.id ? updated : i)))
    },
  })
}

export function useDeleteItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (item: Item) => {
      unwrap(await supabase.from('items').delete().eq('id', item.id))
      await removePhotos(item.photo_url, item.cutout_url, item.thumb_path)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.items }),
  })
}

export function useWearStats(itemId: string) {
  return useQuery({
    queryKey: keys.wearStats(itemId),
    queryFn: async () => {
      const rows = unwrap(
        await supabase.from('wear_log').select('date').contains('item_ids', [itemId]).order('date', { ascending: false }),
      )
      return { count: rows.length, lastWorn: rows[0]?.date ?? null }
    },
  })
}

// ---------------------------------------------------------------------------
// Intake drafts
// ---------------------------------------------------------------------------

const STUCK_MS = 2 * 60 * 1000

/** A draft whose tagging never finished (app closed, network dropped). */
export function isStuck(d: Draft, now = Date.now()): boolean {
  return (d.status === 'pending' || d.status === 'tagging') && now - Date.parse(d.updated_at) > STUCK_MS
}

export function useDrafts() {
  return useQuery({
    queryKey: keys.drafts,
    queryFn: async () =>
      unwrap(await supabase.from('intake_drafts').select('*').order('created_at', { ascending: true })),
    // Poll while anything is still being tagged.
    refetchInterval: (q) =>
      q.state.data?.some((d) => (d.status === 'pending' || d.status === 'tagging') && !isStuck(d)) ? 3000 : false,
  })
}

export async function tagDraft(draftId: string): Promise<void> {
  // Errors are also recorded on the draft by the function; this only surfaces network failures.
  const { error } = await supabase.functions.invoke('tag-item', { body: { draft_id: draftId } })
  if (error) console.warn('tag-item failed', error.message)
}

export function useRetryTagging() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (draftId: string) => {
      await supabase.from('intake_drafts').update({ status: 'pending', error: null }).eq('id', draftId)
      void qc.invalidateQueries({ queryKey: keys.drafts })
      await tagDraft(draftId)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.drafts }),
  })
}

/** Save a reviewed draft as an item (same id, same photo paths), then drop the draft. */
export function useSaveDraft() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ draft, row }: { draft: Draft; row: Omit<Database['public']['Tables']['items']['Insert'], 'id'> }) => {
      const { error } = await supabase.from('items').insert({
        ...row,
        id: draft.id,
        photo_url: draft.photo_path,
        cutout_url: draft.cutout_path,
        thumb_path: draft.thumb_path,
        ai_raw: draft.tags ? { ...(draft.ai_meta as object | null), tags: draft.tags } : null,
      })
      // 23505 = already saved on an earlier attempt whose draft delete failed.
      if (error && error.code !== '23505') throw new Error(error.message)
      unwrap(await supabase.from('intake_drafts').delete().eq('id', draft.id))
    },
    onSuccess: (_d, { draft }) => {
      void qc.invalidateQueries({ queryKey: keys.items })
      void qc.invalidateQueries({ queryKey: keys.drafts })
      // URL imports are made server-side without a thumbnail; make one now.
      if (!draft.thumb_path) void backfillThumbnails()
    },
  })
}

export function useDiscardDraft() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (draft: Draft) => {
      unwrap(await supabase.from('intake_drafts').delete().eq('id', draft.id))
      await removePhotos(draft.photo_path, draft.cutout_path, draft.thumb_path)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.drafts }),
  })
}

// ---------------------------------------------------------------------------
// Import by URL
// ---------------------------------------------------------------------------

export type ImportResult = { draft_id: string; status: 'ready' | 'error'; product: { name: string | null; brand: string | null } }

/** An import the server couldn't complete; `fallback` = save the image and add it as a photo. */
export class ImportError extends Error {
  readonly fallback: boolean
  constructor(message: string, fallback: boolean) {
    super(message)
    this.fallback = fallback
  }
}

export function useImportUrl() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (url: string): Promise<ImportResult> => {
      const { data, error } = await supabase.functions.invoke<ImportResult>('import-url', { body: { url } })
      if (error instanceof FunctionsHttpError) {
        const body = (await error.context.json().catch(() => ({}))) as { error?: string; fallback?: boolean }
        throw new ImportError(body.error ?? 'Import failed', Boolean(body.fallback))
      }
      if (error || !data) throw new ImportError(error?.message ?? 'Import failed', false)
      return data
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.drafts }),
  })
}
