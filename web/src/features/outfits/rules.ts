import type { OutfitSlot } from '../../lib/supabase'
import type { Category } from '../../lib/vocab'

export const SLOTS: OutfitSlot[] = ['top', 'bottom', 'one_piece', 'outer', 'shoes', 'accessory']

/** Slots that hold one item; accessories can be several. */
export const SINGLE_SLOTS = new Set<OutfitSlot>(['top', 'bottom', 'one_piece', 'outer', 'shoes'])

/** Category and slot share the same vocabulary. */
export const slotFor = (category: Category | string): OutfitSlot => category as OutfitSlot

export type Selection = Partial<Record<OutfitSlot, string[]>>

/** Toggle an item in a slot: single slots replace, accessory toggles membership. */
export function toggleInSelection(sel: Selection, slot: OutfitSlot, itemId: string): Selection {
  const current = sel[slot] ?? []
  const has = current.includes(itemId)
  const next = SINGLE_SLOTS.has(slot) ? (has ? [] : [itemId]) : has ? current.filter((i) => i !== itemId) : [...current, itemId]
  const out: Selection = { ...sel, [slot]: next }
  // A one-piece replaces top + bottom, and vice versa.
  if (next.length > 0 && slot === 'one_piece') {
    out.top = []
    out.bottom = []
  }
  if (next.length > 0 && (slot === 'top' || slot === 'bottom')) out.one_piece = []
  return out
}

export function selectionItems(sel: Selection): { item_id: string; slot: OutfitSlot }[] {
  return SLOTS.flatMap((slot) => (sel[slot] ?? []).map((item_id) => ({ item_id, slot })))
}

export function selectionFrom(rows: { item_id: string; slot: OutfitSlot }[]): Selection {
  const sel: Selection = {}
  for (const r of rows) (sel[r.slot] ??= []).push(r.item_id)
  return sel
}

/** Problems that block saving. Manual outfits are lenient: only the core is required. */
export function outfitProblems(sel: Selection): string[] {
  const n = (s: OutfitSlot) => sel[s]?.length ?? 0
  const problems: string[] = []
  const hasBody = n('one_piece') > 0 || (n('top') > 0 && n('bottom') > 0)
  if (!hasBody) problems.push('Pick a top and a bottom, or a one-piece.')
  return problems
}
