import { describeCode, formatRange } from '../../lib/stylist'
import type { PickWeather } from './api'

function icon(code: number): string {
  if (code === 0) return '☀️'
  if (code <= 2) return '⛅'
  if (code === 3) return '☁️'
  if (code <= 48) return '🌫️'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return '❄️'
  if (code >= 95) return '⛈️'
  return '🌧️'
}

export function WeatherCard({ w, units, place }: { w: PickWeather; units: 'imperial' | 'metric'; place: string | null }) {
  const wind = units === 'imperial' ? `${Math.round(w.windMax * 0.621)} mph` : `${Math.round(w.windMax)} km/h`
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="flex items-center gap-3">
        <span className="text-4xl" aria-hidden>{icon(w.code)}</span>
        <div className="min-w-0">
          <p className="text-lg font-semibold">Feels like {formatRange(w.feelsLow, w.feelsHigh, units)}</p>
          <p className="text-sm text-stone-600">
            {describeCode(w.code)} · {w.precipProb}% rain · wind {wind}
          </p>
          {place && <p className="truncate text-xs text-stone-500">{place} · 7am–10pm</p>}
        </div>
      </div>
      {(w.missingRainLayer || w.relaxLevel > 0) && (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {w.missingRainLayer && 'Rain is likely, but no waterproof layer in your closet fits today. '}
          {w.relaxLevel > 0 && 'Few items fit this weather, so the rules were loosened.'}
        </p>
      )}
      <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="mt-2 block text-[11px] text-stone-400">
        Weather data by Open-Meteo.com
      </a>
    </div>
  )
}
