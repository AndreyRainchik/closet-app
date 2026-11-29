// Open-Meteo (free, no key; attribution shown in the app). Validated with zod.
import { z } from './deps.ts'
import { type DayWeather, summarizeDay } from './stylist/weather.ts'

const ForecastSchema = z.object({
  timezone: z.string(),
  hourly: z.object({
    time: z.array(z.string()),
    temperature_2m: z.array(z.number()),
    apparent_temperature: z.array(z.number()),
    precipitation_probability: z.array(z.number().nullable()),
    precipitation: z.array(z.number().nullable()),
    wind_speed_10m: z.array(z.number()),
    weather_code: z.array(z.number()),
  }),
})

/** Today's (local `date`) daytime summary for a location. Units: °C, km/h, mm. */
export async function fetchDayWeather(lat: number, lon: number, timezone: string, date: string): Promise<DayWeather> {
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.search = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    timezone,
    hourly: 'temperature_2m,apparent_temperature,precipitation_probability,precipitation,wind_speed_10m,weather_code',
    forecast_days: '2',
  }).toString()
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) })
  if (!res.ok) throw new Error(`Open-Meteo forecast failed: ${res.status}`)
  const data = ForecastSchema.parse(await res.json())
  const day = summarizeDay(data.hourly, date)
  if (!day) throw new Error(`Open-Meteo returned no daytime hours for ${date}`)
  return day
}

const GeocodeSchema = z.object({
  results: z
    .array(
      z.object({
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        timezone: z.string().optional(),
        country: z.string().optional(),
        admin1: z.string().optional(),
      }),
    )
    .optional(),
})

export type Place = { label: string; lat: number; lon: number; timezone: string }

export async function geocode(query: string): Promise<Place[]> {
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search')
  url.search = new URLSearchParams({ name: query, count: '6', language: 'en', format: 'json' }).toString()
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) })
  if (!res.ok) throw new Error(`Open-Meteo geocoding failed: ${res.status}`)
  const data = GeocodeSchema.parse(await res.json())
  return (data.results ?? []).map((r) => ({
    label: [r.name, r.admin1, r.country].filter(Boolean).join(', '),
    lat: r.latitude,
    lon: r.longitude,
    timezone: r.timezone ?? 'UTC',
  }))
}
