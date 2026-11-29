import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ItemImage } from '../../components/ItemImage'
import { Button, ButtonLink, Empty, ErrorText, inputClass } from '../../components/ui'
import { useItemImages } from '../../lib/photos'
import { itemAllowed, localDate, planDay, seasonFor, type Slot } from '../../lib/stylist'
import type { Item } from '../../lib/supabase'
import { CATEGORY_LABELS } from '../../lib/vocab'
import { useItems } from '../closet/api'
import { useProfile } from '../settings/api'
import { type DailyPickRow, type Pick, type PickItem, type Swap, useGeneratePick, useSetFeedback, useTodayPick, useUndoWear, useWearPick } from './api'
import { TargetCard } from './TargetCard'
import { WeatherCard } from './WeatherCard'

const name = (i: Item | undefined) => i?.name ?? i?.subcategory ?? i?.category ?? 'Removed item'

export function TodayPage() {
  const profile = useProfile()
  const p = profile.data
  const date = useMemo(() => (p ? localDate(p.timezone) : null), [p])
  const pick = useTodayPick(date)
  const generate = useGeneratePick(date)
  const items = useItems()
  const byId = useMemo(() => new Map((items.data ?? []).map((i) => [i.id, i])), [items.data])
  const images = useItemImages(items.data ?? [])

  if (profile.isPending) return null
  const heading = date
    ? new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
    : 'Today'

  return (
    <section className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="text-2xl font-semibold">Today</h1>
      <p className="text-sm text-stone-500">{heading}</p>
      <ErrorText error={profile.error ?? pick.error} />

      {p && p.home_lat == null ? (
        <div className="mt-4">
          <Empty>
            Set your home location to get weather-aware picks.{' '}
            <ButtonLink to="/settings" variant="ghost">Open Settings</ButtonLink>
          </Empty>
        </div>
      ) : pick.isPending ? null : !pick.data ? (
        <div className="mt-4 rounded-2xl bg-white p-5 text-center shadow-sm">
          {p?.auto_pick ? (
            <>
              <p className="text-stone-700">No picks yet today.</p>
              <p className="mt-1 text-sm text-stone-500">They arrive automatically after {p.pick_time.slice(0, 5)}, or get them now.</p>
            </>
          ) : (
            <>
              <p className="text-stone-700">Want outfit ideas for today?</p>
              <p className="mt-1 text-sm text-stone-500">Automatic picks are off. Turn them on in Settings to get them each morning.</p>
            </>
          )}
          <Button className="mt-4" disabled={generate.isPending} onClick={() => generate.mutate()}>
            {generate.isPending ? 'Checking the weather and your closet…' : 'Get today’s picks'}
          </Button>
          <ErrorText error={generate.error} />
        </div>
      ) : (
        <PickView row={pick.data} byId={byId} images={images} generate={generate} lat={p?.home_lat ?? 0} offset={p?.warmth_offset ?? 0} dailyFormality={p?.daily_formality ?? 2} place={p?.home_label ?? null} units={p?.units ?? 'imperial'} />
      )}
    </section>
  )
}

type ViewProps = {
  row: DailyPickRow
  byId: Map<string, Item>
  images: Record<string, string | undefined>
  generate: ReturnType<typeof useGeneratePick>
  lat: number
  offset: number
  dailyFormality: number
  place: string | null
  units: 'imperial' | 'metric'
}

function PickView({ row, byId, images, generate, lat, offset, dailyFormality, place, units }: ViewProps) {
  const feedback = useSetFeedback()
  const undo = useUndoWear()
  const [skipping, setSkipping] = useState(false)
  const [note, setNote] = useState('')
  const worn = row.feedback === 'worn' || row.feedback === 'swapped'
  const chosen = row.chosen_index != null ? row.candidates[row.chosen_index] : undefined

  return (
    <div className="mt-4 flex flex-col gap-4">
      {row.weather && <WeatherCard w={row.weather} units={units} place={place} />}
      {row.weather && row.candidates.length > 0 && (
        <TargetCard w={row.weather} units={units} fallback={{ warmthOffset: offset, dailyFormality, lat }} />
      )}

      {row.candidates.length === 0 ? (
        <Empty>
          Nothing in your closet fits today’s weather. Check that items are marked Available, or add some for this season.
        </Empty>
      ) : worn && chosen ? (
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="font-medium">Wearing today ✓</p>
          <ItemRow items={chosen.items} byId={byId} images={images} />
          {row.feedback === 'swapped' && <p className="mt-2 text-xs text-stone-500">With {chosen.swapped?.length ?? 0} swapped {chosen.swapped?.length === 1 ? 'piece' : 'pieces'}.</p>}
          <div className="mt-3 flex items-center gap-4 text-sm">
            <Link to="/outfits/calendar" className="underline">Wear log</Link>
            <button type="button" className="text-stone-500 underline" disabled={undo.isPending} onClick={() => undo.mutate(row)}>
              Undo
            </button>
          </div>
          <ErrorText error={undo.error} />
        </div>
      ) : (
        <>
          {row.candidates.map((c, i) => (
            <PickCard
              key={`${row.id}-${c.id}`}
              row={row}
              index={i}
              pick={c}
              byId={byId}
              images={images}
              liked={row.feedback === 'liked' && row.chosen_index === i}
              onLike={() => feedback.mutate(row.feedback === 'liked' && row.chosen_index === i ? { row, feedback: null } : { row, feedback: 'liked', index: i })}
              plan={row.weather ? planDay(row.weather, offset, seasonFor(row.date, lat)) : null}
            />
          ))}

          {row.feedback === 'skipped' ? (
            <p className="text-center text-sm text-stone-500">
              Skipped today{row.reason ? ` (“${row.reason}”)` : ''}.{' '}
              <button type="button" className="underline" onClick={() => feedback.mutate({ row, feedback: null })}>Undo</button>
            </p>
          ) : skipping ? (
            <div className="rounded-2xl bg-white p-4 shadow-sm">
              <input className={inputClass} placeholder="What was off? (optional, helps future picks)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} />
              <div className="mt-2 flex gap-2">
                <Button variant="secondary" className="flex-1" disabled={feedback.isPending} onClick={() => feedback.mutate({ row, feedback: 'skipped', reason: note }, { onSuccess: () => setSkipping(false) })}>
                  Skip today
                </Button>
                <Button variant="ghost" onClick={() => setSkipping(false)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <div className="flex justify-center gap-6 text-sm text-stone-600">
              <button type="button" className="underline" onClick={() => setSkipping(true)}>None of these</button>
              {!row.feedback && (
                <button type="button" className="underline" disabled={generate.isPending} onClick={() => generate.mutate()}>
                  {generate.isPending ? 'Picking…' : 'Different picks'}
                </button>
              )}
            </div>
          )}
          <ErrorText error={feedback.error ?? generate.error} />
        </>
      )}
    </div>
  )
}

function ItemRow({ items, byId, images }: { items: PickItem[]; byId: Map<string, Item>; images: Record<string, string | undefined> }) {
  return (
    <ul className="mt-3 grid grid-cols-4 gap-2">
      {items.map((x) => (
        <li key={`${x.slot}-${x.item_id}`}>
          <ItemImage src={images[x.item_id]} alt={name(byId.get(x.item_id))} className="aspect-square" />
          <p className="mt-1 truncate text-[11px] text-stone-600">{name(byId.get(x.item_id))}</p>
        </li>
      ))}
    </ul>
  )
}

type CardProps = {
  row: DailyPickRow
  index: number
  pick: Pick
  byId: Map<string, Item>
  images: Record<string, string | undefined>
  liked: boolean
  onLike: () => void
  plan: ReturnType<typeof planDay> | null
}

function PickCard({ row, index, pick, byId, images, liked, onLike, plan }: CardProps) {
  const wear = useWearPick()
  const [items, setItems] = useState<PickItem[]>(pick.items)
  const [swapped, setSwapped] = useState<Swap[]>([])
  const [swapSlot, setSwapSlot] = useState<Slot | null>(null)
  const [showAll, setShowAll] = useState(false)

  const alternatives = useMemo(() => {
    if (!swapSlot) return []
    const current = items.find((x) => x.slot === swapSlot)?.item_id
    const all = [...byId.values()].filter((i) => i.category === swapSlot && i.status === 'available' && i.id !== current)
    const fits = (i: Item) => !plan || itemAllowed(i, swapSlot, plan, { ignoreRecency: true })
    const target = plan?.target[swapSlot] ?? 3
    return (showAll ? all : all.filter(fits)).sort((a, b) => Math.abs(a.warmth - target) - Math.abs(b.warmth - target))
  }, [swapSlot, items, byId, plan, showAll])

  const replace = (slot: Slot, to: string) => {
    const from = pick.items.find((x) => x.slot === slot)?.item_id
    setItems((prev) => prev.map((x) => (x.slot === slot ? { ...x, item_id: to } : x)))
    setSwapped((prev) => {
      const rest = prev.filter((s) => s.slot !== slot)
      return from && from !== to ? [...rest, { slot, from, to }] : rest
    })
    setSwapSlot(null)
    setShowAll(false)
  }

  return (
    <article className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-stone-700">{pick.reason || 'A solid fit for today’s weather.'}</p>
        <button type="button" aria-pressed={liked} aria-label="Like" onClick={onLike} className="text-xl leading-none">
          {liked ? '♥' : '♡'}
        </button>
      </div>

      <ul className="mt-3 grid grid-cols-4 gap-2">
        {items.map((x) => (
          <li key={x.slot}>
            <button
              type="button"
              onClick={() => setSwapSlot(swapSlot === x.slot ? null : x.slot)}
              className={`block w-full rounded-xl ring-offset-2 ${swapSlot === x.slot ? 'ring-2 ring-stone-900' : ''}`}
              aria-label={`Swap ${CATEGORY_LABELS[x.slot]}`}
            >
              <ItemImage src={images[x.item_id]} alt={name(byId.get(x.item_id))} className="aspect-square" />
            </button>
            <p className="mt-1 truncate text-[11px] text-stone-600">
              {swapped.some((s) => s.slot === x.slot) && '↺ '}
              {name(byId.get(x.item_id))}
            </p>
          </li>
        ))}
      </ul>

      {swapSlot && (
        <div className="mt-3 rounded-xl bg-stone-50 p-3">
          <p className="mb-2 text-sm font-medium">Swap {CATEGORY_LABELS[swapSlot].toLowerCase()}</p>
          {alternatives.length === 0 ? (
            <p className="text-sm text-stone-500">No other {showAll ? '' : 'weather-appropriate '}options.</p>
          ) : (
            <ul className="grid grid-cols-4 gap-2">
              {alternatives.map((i) => (
                <li key={i.id}>
                  <button type="button" className="block w-full" onClick={() => replace(swapSlot, i.id)}>
                    <ItemImage src={images[i.id]} alt={name(i)} className="aspect-square" />
                    <p className="mt-1 truncate text-[11px] text-stone-600">{name(i)}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="mt-2 text-xs text-stone-500 underline" onClick={() => setShowAll(!showAll)}>
            {showAll ? 'Only weather-appropriate' : 'Show everything'}
          </button>
        </div>
      )}

      <div className="mt-3 flex items-center gap-3">
        <Button className="flex-1" disabled={wear.isPending} onClick={() => wear.mutate({ row, index, items, swapped })}>
          {wear.isPending ? 'Logging…' : swapped.length ? 'Wear with swaps' : 'Wear this'}
        </Button>
        {!swapSlot && <span className="text-xs text-stone-500">Tap a piece to swap it</span>}
      </div>
      <ErrorText error={wear.error} />
    </article>
  )
}
