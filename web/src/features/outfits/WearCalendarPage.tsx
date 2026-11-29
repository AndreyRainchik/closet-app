import { useMemo, useState } from 'react'
import { ItemImage } from '../../components/ItemImage'
import { Button, ErrorText, inputClass } from '../../components/ui'
import { useItemImages } from '../../lib/photos'
import { useItems } from '../closet/api'
import { outfitItemIds, useDeleteWear, useLogWear, useOutfits, useWearLog } from './api'
import { monthGrid, monthRange, shiftMonth, today } from './calendar'
import { ItemPicker } from './ItemPicker'
import { OutfitsTabs } from './OutfitsTabs'

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

export function WearCalendarPage() {
  const [{ year, month }, setMonth] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() }
  })
  const [selected, setSelected] = useState(today)
  const { from, to } = monthRange(year, month)
  const weeks = useMemo(() => monthGrid(year, month), [year, month])
  // Fetch the padded weeks too, so neighbouring days show their entries.
  const wear = useWearLog(weeks[0]![0]!.date, weeks.at(-1)!.at(-1)!.date)
  const items = useItems()
  const outfits = useOutfits()
  const images = useItemImages(items.data ?? [])

  const byDate = useMemo(() => {
    const m = new Map<string, NonNullable<typeof wear.data>>()
    for (const e of wear.data ?? []) m.set(e.date, [...(m.get(e.date) ?? []), e])
    return m
  }, [wear.data])
  const monthName = new Date(year, month, 1).toLocaleString(undefined, { month: 'long', year: 'numeric' })
  const dayEntries = byDate.get(selected) ?? []
  const wornDays = [...byDate.keys()].filter((d) => d >= from && d <= to).length

  return (
    <section className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="text-2xl font-semibold">Outfits</h1>
      <div className="mt-4">
        <OutfitsTabs />
      </div>

      <div className="mt-4 flex items-center justify-between">
        <button type="button" className="px-3 py-1 text-xl" aria-label="Previous month" onClick={() => setMonth(shiftMonth(year, month, -1))}>
          ‹
        </button>
        <div className="text-center">
          <p className="font-medium">{monthName}</p>
          <p className="text-xs text-stone-500">{wornDays} days logged</p>
        </div>
        <button type="button" className="px-3 py-1 text-xl" aria-label="Next month" onClick={() => setMonth(shiftMonth(year, month, 1))}>
          ›
        </button>
      </div>

      <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs text-stone-500">
        {WEEKDAYS.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {weeks.flat().map((cell) => {
          const entries = byDate.get(cell.date) ?? []
          const firstItem = entries[0]?.item_ids[0]
          return (
            <button
              key={cell.date}
              type="button"
              onClick={() => setSelected(cell.date)}
              className={`relative aspect-square overflow-hidden rounded-lg border text-left ${
                cell.date === selected ? 'border-stone-900' : 'border-transparent'
              } ${cell.inMonth ? 'bg-white' : 'bg-stone-100 opacity-60'}`}
            >
              {firstItem && images[firstItem] && (
                <img src={images[firstItem]} alt="" className="absolute inset-0 h-full w-full object-contain p-1" />
              )}
              <span className={`absolute top-0.5 left-1 text-[11px] ${cell.date === today() ? 'font-bold' : ''}`}>{cell.day}</span>
              {entries.length > 1 && (
                <span className="absolute right-1 bottom-0.5 text-[10px] text-stone-500">+{entries.length - 1}</span>
              )}
            </button>
          )
        })}
      </div>
      <ErrorText error={wear.error} />

      <DayPanel
        key={selected}
        date={selected}
        entries={dayEntries}
        images={images}
        outfits={outfits.data ?? []}
        items={items.data ?? []}
      />
    </section>
  )
}

type DayPanelProps = {
  date: string
  entries: NonNullable<ReturnType<typeof useWearLog>['data']>
  images: Record<string, string | undefined>
  outfits: NonNullable<ReturnType<typeof useOutfits>['data']>
  items: NonNullable<ReturnType<typeof useItems>['data']>
}

function DayPanel({ date, entries, images, outfits, items }: DayPanelProps) {
  const logWear = useLogWear()
  const del = useDeleteWear()
  const [mode, setMode] = useState<'none' | 'outfit' | 'items'>('none')
  const [outfitId, setOutfitId] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const outfitName = (id: string | null) => outfits.find((o) => o.id === id)?.name ?? 'Outfit'
  const label = new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })

  const done = () => {
    setMode('none')
    setPicked([])
    setOutfitId('')
  }

  return (
    <div className="mt-6 rounded-2xl bg-white p-4 shadow-sm">
      <p className="font-medium">{label}</p>
      {entries.length === 0 && <p className="mt-1 text-sm text-stone-500">Nothing logged.</p>}
      <ul className="mt-3 flex flex-col gap-3">
        {entries.map((e) => (
          <li key={e.id}>
            <div className="flex items-center justify-between">
              <span className="text-sm text-stone-700">{e.outfit_id ? outfitName(e.outfit_id) : 'Items'}</span>
              <button type="button" className="text-xs text-red-700" disabled={del.isPending} onClick={() => del.mutate(e.id)}>
                Remove
              </button>
            </div>
            <div className="mt-1 flex gap-1.5 overflow-x-auto">
              {e.item_ids.map((id) => (
                <ItemImage key={id} src={images[id]} alt="" className="h-14 w-14 shrink-0" />
              ))}
            </div>
          </li>
        ))}
      </ul>

      {date <= today() && mode === 'none' && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => setMode('outfit')} disabled={outfits.length === 0}>
            Log an outfit
          </Button>
          <Button variant="secondary" onClick={() => setMode('items')}>
            Log items
          </Button>
        </div>
      )}

      {mode === 'outfit' && (
        <div className="mt-4 flex gap-2">
          <select className={inputClass} value={outfitId} onChange={(e) => setOutfitId(e.target.value)}>
            <option value="">Choose an outfit…</option>
            {outfits.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name ?? 'Untitled'}
              </option>
            ))}
          </select>
          <Button
            disabled={!outfitId || logWear.isPending}
            onClick={() => {
              const o = outfits.find((x) => x.id === outfitId)
              if (o) logWear.mutate({ date, outfit_id: o.id, item_ids: outfitItemIds(o) }, { onSuccess: done })
            }}
          >
            Log
          </Button>
        </div>
      )}

      {mode === 'items' && (
        <div className="mt-4">
          <ItemPicker
            items={items}
            selected={picked}
            onToggle={(i) => setPicked((p) => (p.includes(i.id) ? p.filter((x) => x !== i.id) : [...p, i.id]))}
          />
          <div className="mt-3 flex gap-2">
            <Button
              className="flex-1"
              disabled={picked.length === 0 || logWear.isPending}
              onClick={() => logWear.mutate({ date, item_ids: picked }, { onSuccess: done })}
            >
              Log {picked.length || ''} {picked.length === 1 ? 'item' : 'items'}
            </Button>
            <Button variant="ghost" onClick={done}>
              Cancel
            </Button>
          </div>
        </div>
      )}
      <ErrorText error={logWear.error ?? del.error} />
    </div>
  )
}
