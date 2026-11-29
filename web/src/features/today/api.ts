import { FunctionsHttpError } from '@supabase/supabase-js'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { DayPlan, DayWeather, Slot } from '../../lib/stylist'
import { supabase, unwrap } from '../../lib/supabase'
import type { Json } from '../../lib/database.types'
import { keys as closetKeys } from '../closet/api'
import { keys as outfitKeys } from '../outfits/api'

export type PickItem = { slot: Slot; item_id: string }
export type Swap = { slot: Slot; from: string; to: string }
export type Pick = { id: string; items: PickItem[]; score: number; reason: string; source: 'ai' | 'code'; swapped?: Swap[] }
/** What the stylist aimed for (saved with picks made after this was added). */
export type PickTarget = { plan: DayPlan; warmthOffset: number; dailyFormality: number; waterproofOuter: boolean }
export type PickWeather = DayWeather & {
  relaxLevel: number
  missingRainLayer: boolean
  units: 'imperial' | 'metric'
  target?: PickTarget
}

export type DailyPickRow = {
  id: string
  date: string
  candidates: Pick[]
  weather: PickWeather | null
  feedback: 'liked' | 'skipped' | 'worn' | 'swapped' | null
  chosen_index: number | null
  chosen_outfit_id: string | null
  reason: string | null
}

const pickKey = (date: string) => ['daily-pick', date] as const

export function useTodayPick(date: string | null) {
  return useQuery({
    queryKey: pickKey(date ?? ''),
    enabled: Boolean(date),
    queryFn: async () =>
      unwrap(await supabase.from('daily_picks').select('*').eq('date', date!).maybeSingle()) as unknown as DailyPickRow | null,
  })
}

async function functionError(error: unknown): Promise<Error> {
  if (error instanceof FunctionsHttpError) {
    const body = (await error.context.json().catch(() => ({}))) as { error?: string }
    return new Error(body.error ?? 'Could not make picks')
  }
  return error instanceof Error ? error : new Error(String(error))
}

export function useGeneratePick(date: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.functions.invoke('daily-pick', { body: { mode: 'generate' } })
      if (error) throw await functionError(error)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: pickKey(date ?? '') }),
  })
}

function invalidateAll(qc: ReturnType<typeof useQueryClient>, date: string) {
  void qc.invalidateQueries({ queryKey: pickKey(date) })
  void qc.invalidateQueries({ queryKey: outfitKeys.outfits })
  void qc.invalidateQueries({ queryKey: outfitKeys.wearAll })
  void qc.invalidateQueries({ queryKey: ['wear-stats'] })
  void qc.invalidateQueries({ queryKey: closetKeys.items })
}

/** Wear pick `index` (possibly with swapped pieces): saves an outfit, logs the wear, records feedback. */
export function useWearPick() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ row, index, items, swapped }: { row: DailyPickRow; index: number; items: PickItem[]; swapped: Swap[] }) => {
      const outfit = unwrap(
        await supabase
          .from('outfits')
          .insert({ name: `Daily pick ${row.date}`, source: 'daily', occasion: 'everyday' })
          .select('id')
          .single(),
      )
      unwrap(await supabase.from('outfit_items').insert(items.map((x) => ({ ...x, outfit_id: outfit.id }))))
      unwrap(
        await supabase.from('wear_log').insert({
          date: row.date,
          outfit_id: outfit.id,
          item_ids: items.map((x) => x.item_id),
          weather: row.weather as unknown as Json,
        }),
      )
      const candidates = row.candidates.map((c, i) => (i === index ? { ...c, items, swapped } : c))
      unwrap(
        await supabase
          .from('daily_picks')
          .update({
            feedback: swapped.length > 0 ? 'swapped' : 'worn',
            chosen_index: index,
            chosen_outfit_id: outfit.id,
            candidates: candidates as unknown as Json[],
          })
          .eq('id', row.id),
      )
    },
    onSettled: (_d, _e, v) => invalidateAll(qc, v.row.date),
  })
}

export function useSetFeedback() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ row, feedback, index, reason }: { row: DailyPickRow; feedback: 'liked' | 'skipped' | null; index?: number; reason?: string }) =>
      unwrap(
        await supabase
          .from('daily_picks')
          .update({ feedback, chosen_index: index ?? null, reason: reason?.trim() || null })
          .eq('id', row.id),
      ),
    onSettled: (_d, _e, v) => qc.invalidateQueries({ queryKey: pickKey(v.row.date) }),
  })
}

/** Undo "wore it": remove the wear entry and the saved outfit, restore swapped pieces. */
export function useUndoWear() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (row: DailyPickRow) => {
      if (row.chosen_outfit_id) {
        unwrap(await supabase.from('wear_log').delete().eq('outfit_id', row.chosen_outfit_id))
        unwrap(await supabase.from('outfits').delete().eq('id', row.chosen_outfit_id))
      }
      const candidates = row.candidates.map((c, i) => {
        if (i !== row.chosen_index || !c.swapped?.length) return c
        const items = c.items.map((x) => {
          const s = c.swapped!.find((sw) => sw.slot === x.slot && sw.to === x.item_id)
          return s ? { ...x, item_id: s.from } : x
        })
        return { ...c, items, swapped: [] }
      })
      unwrap(
        await supabase
          .from('daily_picks')
          .update({ feedback: null, chosen_index: null, chosen_outfit_id: null, candidates: candidates as unknown as Json[] })
          .eq('id', row.id),
      )
    },
    onSettled: (_d, _e, row) => invalidateAll(qc, row.date),
  })
}
