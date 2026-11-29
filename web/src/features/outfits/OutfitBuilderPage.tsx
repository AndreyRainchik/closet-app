import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Page } from '../../components/Page'
import { Button, Empty, ErrorText, Field, inputClass } from '../../components/ui'
import type { OutfitSlot } from '../../lib/supabase'
import { CATEGORY_LABELS } from '../../lib/vocab'
import { useItems } from '../closet/api'
import { type OutfitWithItems, useOutfit, useSaveOutfit } from './api'
import { ItemPicker } from './ItemPicker'
import { outfitProblems, type Selection, selectionFrom, SLOTS, toggleInSelection } from './rules'

export function OutfitBuilderPage() {
  const { id } = useParams()
  const existing = useOutfit(id)
  if (id && existing.isPending) return null
  if (id && !existing.data) return <Page title="Edit outfit"><Empty>Outfit not found.</Empty></Page>
  return <Builder key={id ?? 'new'} outfit={existing.data} />
}

function Builder({ outfit }: { outfit: OutfitWithItems | undefined }) {
  const navigate = useNavigate()
  const items = useItems()
  const save = useSaveOutfit()
  const [name, setName] = useState(outfit?.name ?? '')
  const [occasion, setOccasion] = useState(outfit?.occasion ?? '')
  const [selection, setSelection] = useState<Selection>(outfit ? selectionFrom(outfit.outfit_items) : {})
  const [openSlot, setOpenSlot] = useState<OutfitSlot | null>('top')
  const [tried, setTried] = useState(false)
  const problems = outfitProblems(selection)
  const byId = new Map((items.data ?? []).map((i) => [i.id, i]))

  const onSave = () => {
    setTried(true)
    if (problems.length) return
    save.mutate(
      { id: outfit?.id, name, occasion, selection },
      { onSuccess: (savedId) => navigate(`/outfits/${savedId}`, { replace: true }) },
    )
  }

  return (
    <Page title={outfit ? 'Edit outfit' : 'New outfit'}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Name">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Friday office" />
        </Field>
        <Field label="Occasion">
          <input className={inputClass} value={occasion} onChange={(e) => setOccasion(e.target.value)} placeholder="work" />
        </Field>
      </div>

      <div className="mt-6 flex flex-col gap-2">
        {SLOTS.map((slot) => {
          const chosen = (selection[slot] ?? []).map((id) => byId.get(id)).filter(Boolean)
          const open = openSlot === slot
          return (
            <div key={slot} className="rounded-2xl bg-white shadow-sm">
              <button
                type="button"
                onClick={() => setOpenSlot(open ? null : slot)}
                className="flex w-full items-center justify-between px-4 py-3 text-left"
              >
                <span className="font-medium">{CATEGORY_LABELS[slot]}</span>
                <span className="truncate pl-3 text-sm text-stone-500">
                  {chosen.length ? chosen.map((i) => i!.name ?? i!.subcategory).join(', ') : 'None'}
                </span>
              </button>
              {open && (
                <div className="px-4 pb-4">
                  <ItemPicker
                    items={items.data ?? []}
                    category={slot}
                    selected={selection[slot] ?? []}
                    onToggle={(item) => setSelection((s) => toggleInSelection(s, slot, item.id))}
                  />
                </div>
              )}
            </div>
          )
        })}
      </div>

      {tried && problems.map((p) => <p key={p} className="mt-3 text-sm text-red-700">{p}</p>)}
      <ErrorText error={save.error} />
      <Button className="mt-6 w-full" disabled={save.isPending} onClick={onSave}>
        {save.isPending ? 'Saving…' : 'Save outfit'}
      </Button>
    </Page>
  )
}
