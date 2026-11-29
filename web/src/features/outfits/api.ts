import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type OutfitSlot, supabase, unwrap } from '../../lib/supabase'
import { keys as closetKeys } from '../closet/api'
import { type Selection, selectionItems } from './rules'

export const keys = {
  outfits: ['outfits'] as const,
  wear: (from: string, to: string) => ['wear-log', from, to] as const,
  wearAll: ['wear-log'] as const,
}

export function useOutfits() {
  return useQuery({
    queryKey: keys.outfits,
    queryFn: async () =>
      unwrap(
        await supabase
          .from('outfits')
          .select('*, outfit_items(item_id, slot)')
          .order('created_at', { ascending: false }),
      ),
  })
}
export type OutfitWithItems = NonNullable<ReturnType<typeof useOutfits>['data']>[number]

export function useOutfit(id: string | undefined) {
  const q = useOutfits()
  return { ...q, data: q.data?.find((o) => o.id === id) }
}

type SaveInput = { id?: string; name: string; occasion: string; selection: Selection }

export function useSaveOutfit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, name, occasion, selection }: SaveInput): Promise<string> => {
      const fields = { name: name.trim() || null, occasion: occasion.trim() || null }
      const outfitId = id
        ? unwrap(await supabase.from('outfits').update(fields).eq('id', id).select('id').single()).id
        : unwrap(await supabase.from('outfits').insert({ ...fields, source: 'manual' }).select('id').single()).id
      if (id) unwrap(await supabase.from('outfit_items').delete().eq('outfit_id', id))
      const rows = selectionItems(selection).map((r) => ({ ...r, outfit_id: outfitId }))
      if (rows.length) unwrap(await supabase.from('outfit_items').insert(rows))
      return outfitId
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.outfits }),
  })
}

export function useDeleteOutfit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('outfits').delete().eq('id', id)),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.outfits })
      void qc.invalidateQueries({ queryKey: keys.wearAll })
    },
  })
}

export function useWearLog(from: string, to: string) {
  return useQuery({
    queryKey: keys.wear(from, to),
    queryFn: async () =>
      unwrap(
        await supabase
          .from('wear_log')
          .select('*')
          .gte('date', from)
          .lte('date', to)
          .order('created_at', { ascending: true }),
      ),
  })
}

export function useLogWear() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (entry: { date: string; outfit_id?: string | null; item_ids: string[] }) =>
      unwrap(await supabase.from('wear_log').insert({ outfit_id: null, ...entry })),
    onSuccess: (_d, entry) => {
      void qc.invalidateQueries({ queryKey: keys.wearAll })
      for (const id of entry.item_ids) void qc.invalidateQueries({ queryKey: closetKeys.wearStats(id) })
    },
  })
}

export function useDeleteWear() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('wear_log').delete().eq('id', id)),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.wearAll })
      void qc.invalidateQueries({ queryKey: ['wear-stats'] })
    },
  })
}

export function outfitItemIds(o: { outfit_items: { item_id: string; slot: OutfitSlot }[] }): string[] {
  return o.outfit_items.map((r) => r.item_id)
}
