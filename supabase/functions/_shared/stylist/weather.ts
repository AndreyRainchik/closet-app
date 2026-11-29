// Daytime weather summary the stylist works from. All temperatures °C, wind km/h.
// Pure: shared by the daily-pick function (Deno) and the Today screen (Vite).

export type DayWeather = {
  /** Local date, YYYY-MM-DD. */
  date: string
  /** "Feels like" (apparent) temperature range over the daytime window. */
  feelsLow: number
  feelsHigh: number
  tempLow: number
  tempHigh: number
  /** Highest hourly precipitation probability in the window, 0–100. */
  precipProb: number
  /** Total precipitation in the window, mm. */
  precipMm: number
  windMax: number
  /** Most severe WMO weather code in the window. */
  code: number
}

export type HourlyForecast = {
  time: string[]
  temperature_2m: number[]
  apparent_temperature: number[]
  precipitation_probability: (number | null)[]
  precipitation: (number | null)[]
  wind_speed_10m: number[]
  weather_code: number[]
}

/** Hours that matter for getting dressed: 7:00 to 22:00 local. */
export const DAY_START_HOUR = 7
export const DAY_END_HOUR = 22

const round1 = (n: number) => Math.round(n * 10) / 10

/** Summarize one local date from Open-Meteo hourly data (times are local ISO, "2026-11-30T07:00"). */
export function summarizeDay(h: HourlyForecast, date: string): DayWeather | null {
  const idx: number[] = []
  h.time.forEach((t, i) => {
    const hour = Number(t.slice(11, 13))
    if (t.startsWith(date) && hour >= DAY_START_HOUR && hour <= DAY_END_HOUR) idx.push(i)
  })
  if (idx.length === 0) return null
  const pick = (arr: (number | null)[]) => idx.map((i) => arr[i] ?? 0)
  const feels = pick(h.apparent_temperature)
  const temps = pick(h.temperature_2m)
  return {
    date,
    feelsLow: round1(Math.min(...feels)),
    feelsHigh: round1(Math.max(...feels)),
    tempLow: round1(Math.min(...temps)),
    tempHigh: round1(Math.max(...temps)),
    precipProb: Math.max(...pick(h.precipitation_probability)),
    precipMm: round1(pick(h.precipitation).reduce((a, b) => a + b, 0)),
    windMax: round1(Math.max(...pick(h.wind_speed_10m))),
    code: Math.max(...pick(h.weather_code)),
  }
}

/** Short description of a WMO weather code. */
export function describeCode(code: number): string {
  if (code === 0) return 'clear'
  if (code <= 2) return 'partly cloudy'
  if (code === 3) return 'overcast'
  if (code <= 48) return 'fog'
  if (code <= 57) return 'drizzle'
  if (code <= 67) return 'rain'
  if (code <= 77) return 'snow'
  if (code <= 82) return 'rain showers'
  if (code <= 86) return 'snow showers'
  return 'thunderstorms'
}

export const cToF = (c: number) => Math.round((c * 9) / 5 + 32)

export function formatTemp(c: number, units: 'imperial' | 'metric'): string {
  return units === 'imperial' ? `${cToF(c)}°F` : `${Math.round(c)}°C`
}

export function formatRange(lowC: number, highC: number, units: 'imperial' | 'metric'): string {
  return units === 'imperial'
    ? `${cToF(lowC)}–${cToF(highC)}°F`
    : `${Math.round(lowC)}–${Math.round(highC)}°C`
}
