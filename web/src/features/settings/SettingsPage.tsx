import { useEffect, useState, type FormEvent } from 'react'
import { Page } from '../../components/Page'
import { Button, Chip, ErrorText, Field, inputClass, ScaleInput } from '../../components/ui'
import { currentSubscription, disablePush, enablePush, pushSupport, sendTestPush } from '../../lib/push'
import { supabase } from '../../lib/supabase'
import { FORMALITY_SCALE } from '../../lib/vocab'
import { useSession } from '../auth/auth-context'
import { type Place, searchPlaces, useProfile, useUpdateProfile } from './api'

const OFFSET_LABELS: Record<number, string> = {
  [-2]: 'I run very warm (dress as if 6° warmer)',
  [-1]: 'I run warm (dress as if 3° warmer)',
  0: 'Neutral',
  1: 'I run cold (dress as if 3° colder)',
  2: 'I run very cold (dress as if 6° colder)',
}

export function SettingsPage() {
  const session = useSession()
  const profile = useProfile()
  const update = useUpdateProfile()
  const p = profile.data

  return (
    <Page title="Settings">
      {p && (
        <div className="flex flex-col gap-6">
          <section className="rounded-2xl bg-white p-4 shadow-sm">
            <h2 className="mb-3 font-medium">Stylist</h2>
            <div className="flex flex-col gap-5">
              <LocationField current={p.home_label} onPick={(place) => update.mutate({
                home_label: place.label, home_lat: place.lat, home_lon: place.lon, timezone: place.timezone,
              })} />

              <Field label="Units">
                <div className="flex gap-2">
                  <Chip selected={p.units === 'imperial'} onClick={() => update.mutate({ units: 'imperial' })}>°F</Chip>
                  <Chip selected={p.units === 'metric'} onClick={() => update.mutate({ units: 'metric' })}>°C</Chip>
                </div>
              </Field>

              <Field label="Warmth" hint={OFFSET_LABELS[p.warmth_offset]}>
                <input
                  type="range" min={-2} max={2} step={1} value={p.warmth_offset}
                  onChange={(e) => update.mutate({ warmth_offset: Number(e.target.value) })}
                  className="w-full accent-stone-900"
                  aria-label="Warmth offset"
                />
                <div className="flex justify-between text-xs text-stone-500"><span>Run warm</span><span>Run cold</span></div>
              </Field>

              <Field label="Everyday formality">
                <ScaleInput value={p.daily_formality} onChange={(n) => update.mutate({ daily_formality: n })} labels={FORMALITY_SCALE} />
              </Field>

              <div className="flex flex-col gap-1.5">
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox" className="h-5 w-5" checked={p.auto_pick}
                    onChange={(e) => update.mutate({ auto_pick: e.target.checked })}
                  />
                  <span className="text-sm font-medium text-stone-700">Automatic morning picks</span>
                </label>
                <span className="text-xs text-stone-500">
                  {p.auto_pick
                    ? 'Picks are made for you each morning.'
                    : 'Off: tap “Get today’s picks” on the Today screen when you want ideas.'}
                </span>
              </div>

              {p.auto_pick && (
                <Field label="Morning pick time" hint="Picks are made (and sent) after this time each day, in your home time zone.">
                  <input
                    type="time" className={inputClass} value={p.pick_time.slice(0, 5)}
                    onChange={(e) => e.target.value && update.mutate({ pick_time: e.target.value })}
                  />
                </Field>
              )}

              <StyleNotes initial={p.style_notes ?? ''} onSave={(style_notes) => update.mutate({ style_notes: style_notes || null })} />
            </div>
            <ErrorText error={update.error} />
          </section>

          {/* Notifications only accompany automatic picks. */}
          {p.auto_pick && <Notifications notify={p.notify} onNotifyChange={(notify) => update.mutate({ notify })} />}

          <section className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-stone-600">
              Signed in as <span className="font-medium text-stone-900">{session.user.email}</span>
            </p>
            <Button variant="secondary" className="mt-3" onClick={() => void supabase.auth.signOut()}>
              Sign out
            </Button>
          </section>
        </div>
      )}
      <ErrorText error={profile.error} />
    </Page>
  )
}

function LocationField({ current, onPick }: { current: string | null; onPick: (p: Place) => void }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Place[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  async function search(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      setResults(await searchPlaces(query))
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Field label="Home location" hint={current ? `Now: ${current}` : 'Needed for weather-aware picks.'}>
      <form onSubmit={search} className="flex gap-2">
        <input className={inputClass} placeholder="City" value={query} onChange={(e) => setQuery(e.target.value)} />
        <Button type="submit" variant="secondary" disabled={busy || query.trim().length < 2} className="shrink-0">
          {busy ? '…' : 'Search'}
        </Button>
      </form>
      {results && (
        <ul className="mt-1 divide-y divide-stone-100 rounded-xl border border-stone-200">
          {results.length === 0 && <li className="px-3 py-2 text-sm text-stone-500">No places found.</li>}
          {results.map((r) => (
            <li key={`${r.lat},${r.lon}`}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-sm"
                onClick={() => {
                  onPick(r)
                  setResults(null)
                  setQuery('')
                }}
              >
                {r.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      <ErrorText error={error} />
    </Field>
  )
}

function StyleNotes({ initial, onSave }: { initial: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(initial)
  return (
    <Field label="Style notes" hint="Anything the stylist should know: colors you love, things you never wear, work dress code.">
      <textarea
        className={`${inputClass} min-h-24`}
        value={v}
        maxLength={500}
        onChange={(e) => setV(e.target.value)}
        onBlur={() => v !== initial && onSave(v.trim())}
      />
    </Field>
  )
}

function Notifications({ notify, onNotifyChange }: { notify: boolean; onNotifyChange: (v: boolean) => void }) {
  const support = pushSupport()
  const [subscribed, setSubscribed] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    void currentSubscription().then((s) => setSubscribed(Boolean(s)))
  }, [])

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    setMsg(null)
    try {
      await fn()
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  const reasons: Record<string, string> = {
    'not-configured': 'Push isn’t configured yet (missing VAPID public key).',
    unsupported: 'This browser doesn’t support notifications.',
    'needs-install': 'On iPhone, add the app to your Home Screen and open it from there to turn on notifications.',
    denied: 'Notifications are blocked for this app. Allow them in your device settings.',
  }

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="mb-1 font-medium">Morning notifications</h2>
      <p className="mb-3 text-sm text-stone-600">A text-only notification with the day’s weather and top pick.</p>
      {!support.ok ? (
        <p className="text-sm text-stone-600">{reasons[support.reason]}</p>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {subscribed ? (
              <>
                <Button variant="secondary" disabled={busy} onClick={() => run(async () => {
                  const r = await sendTestPush()
                  setMsg(r.sent > 0 ? 'Sent. It should arrive in a few seconds.' : 'No devices received it.')
                })}>
                  Send test
                </Button>
                <Button variant="ghost" disabled={busy} onClick={() => run(async () => {
                  await disablePush()
                  setSubscribed(false)
                })}>
                  Turn off on this device
                </Button>
              </>
            ) : (
              <Button disabled={busy || subscribed === null} onClick={() => run(async () => {
                await enablePush()
                setSubscribed(true)
                if (!notify) onNotifyChange(true)
              })}>
                Turn on for this device
              </Button>
            )}
          </div>
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" className="h-5 w-5" checked={notify} onChange={(e) => onNotifyChange(e.target.checked)} />
            Send the daily pick notification (all devices)
          </label>
        </div>
      )}
      {msg && <p className="mt-2 text-sm text-stone-700">{msg}</p>}
      <ErrorText error={error} />
    </section>
  )
}
