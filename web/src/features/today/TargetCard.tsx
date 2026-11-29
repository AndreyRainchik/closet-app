import { allowedWarmth, type DayPlan, formatRange, formatTemp, OFFSET_STEP_C, OUTER_BELOW_C, planDay, seasonFor, type Slot, WINDY_KMH } from '../../lib/stylist'
import { FORMALITY_SCALE, WARMTH_SCALE } from '../../lib/vocab'
import type { PickTarget, PickWeather } from './api'

type Props = {
  w: PickWeather
  units: 'imperial' | 'metric'
  /** Current settings, used only for older picks saved without their targets. */
  fallback: { warmthOffset: number; dailyFormality: number; lat: number }
}

const SLOT_LABEL: Record<Slot, string> = { top: 'Top', bottom: 'Bottom', one_piece: 'One-piece', outer: 'Outer layer', shoes: 'Shoes' }

function range(plan: DayPlan, slot: Slot): string {
  const r = allowedWarmth(plan, slot)
  if (!r) return '—'
  return r.min === r.max ? `${r.min}` : `${r.min}–${r.max}`
}

/** The offset's temperature shift in the user's units (3 °C ≈ 5 °F per step). */
const shift = (offset: number, units: 'imperial' | 'metric') =>
  units === 'imperial' ? `${Math.round(Math.abs(offset) * OFFSET_STEP_C * 1.8)}°F` : `${Math.abs(offset) * OFFSET_STEP_C}°C`

const level = (target: number) => WARMTH_SCALE[Math.round(target) as keyof typeof WARMTH_SCALE]

/** "What the stylist aimed for": felt temperature, layers, warmth per slot, formality. */
export function TargetCard({ w, units, fallback }: Props) {
  const saved = w.target
  const t: PickTarget = saved ?? {
    plan: planDay(w, fallback.warmthOffset, seasonFor(w.date, fallback.lat)),
    warmthOffset: fallback.warmthOffset,
    dailyFormality: fallback.dailyFormality,
    waterproofOuter: false,
  }
  const { plan } = t
  const slots: Slot[] = plan.needsOuter ? ['top', 'bottom', 'outer', 'shoes'] : ['top', 'bottom', 'shoes']
  const formality = FORMALITY_SCALE[t.dailyFormality as keyof typeof FORMALITY_SCALE]

  const layerReasons = [
    plan.feelsLow < OUTER_BELOW_C && `feels ${formatTemp(plan.feelsLow, units)} at its coldest`,
    plan.rain && `${w.precipProb}% chance of rain${t.waterproofOuter ? ', so it must be waterproof' : ''}`,
    plan.needsOuter && plan.windy && `wind up to ${units === 'imperial' ? `${Math.round(w.windMax * 0.621)} mph` : `${Math.round(w.windMax)} km/h`}, so a warmer one`,
  ].filter(Boolean) as string[]

  const summary = [
    `top warmth ${range(plan, 'top')}`,
    plan.needsOuter ? `${t.waterproofOuter ? 'waterproof ' : ''}outer layer` : 'no outer layer',
    formality.toLowerCase(),
  ].join(' · ')

  return (
    <details className="group rounded-2xl bg-white shadow-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
        <span className="min-w-0">
          <span className="block text-xs font-medium uppercase tracking-wide text-stone-500">Targeting</span>
          <span className="block truncate text-sm text-stone-800">{summary}</span>
        </span>
        <span aria-hidden className="text-stone-400 transition-transform group-open:rotate-90">›</span>
      </summary>

      <div className="flex flex-col gap-4 border-t border-stone-100 px-4 py-3 text-sm">
        <div>
          <p className="font-medium">Dressing for {formatRange(plan.feelsLow, plan.feelsHigh, units)}</p>
          <p className="text-stone-600">
            {t.warmthOffset === 0
              ? 'Feels-like temperature, 7am–10pm.'
              : `Forecast feels like ${formatRange(w.feelsLow, w.feelsHigh, units)}; you run ${t.warmthOffset > 0 ? 'cold' : 'warm'}, so the picks dress for ${shift(t.warmthOffset, units)} ${t.warmthOffset > 0 ? 'colder' : 'warmer'}.`}
          </p>
        </div>

        <div>
          <p className="font-medium">{plan.needsOuter ? 'Outer layer needed' : 'No outer layer needed'}</p>
          <p className="text-stone-600">
            {plan.needsOuter
              ? `Because it ${layerReasons.join('; ')}.`
              : `Stays above ${formatTemp(OUTER_BELOW_C, units)} feels-like with low rain chance${plan.windy ? '' : ` and wind under ${units === 'imperial' ? `${Math.round(WINDY_KMH * 0.621)} mph` : `${WINDY_KMH} km/h`}`}.`}
          </p>
        </div>

        <div>
          <p className="mb-1 font-medium">Warmth (1–5) that qualifies</p>
          <table className="w-full">
            <tbody>
              {slots.map((slot) => (
                <tr key={slot} className="align-top">
                  <td className="py-0.5 pr-3 text-stone-600">{SLOT_LABEL[slot]}</td>
                  <td className="py-0.5 pr-3 font-medium tabular-nums">{range(plan, slot)}</td>
                  <td className="py-0.5 text-xs text-stone-500">{level(plan.target[slot])}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {plan.minWarmth?.outer && (
            <p className="mt-1 text-xs text-stone-500">
              Cold enough that only coats count as the outer layer (warmth {plan.minWarmth.outer}+), not blazers or light jackets.
            </p>
          )}
          {plan.needsOuter && <p className="mt-1 text-xs text-stone-500">With an outer layer, the top is chosen for the warmest part of the day.</p>}
        </div>

        <div>
          <p className="font-medium">Formality around {t.dailyFormality}: {formality}</p>
          <p className="text-stone-600">Your everyday setting. Pieces in an outfit stay close to each other in formality.</p>
        </div>

        {w.relaxLevel > 0 && <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">Few items fit, so these ranges were widened to find options.</p>}
        {!saved && <p className="text-xs text-stone-500">These picks were made before targets were saved; shown using your current settings.</p>}
      </div>
    </details>
  )
}
