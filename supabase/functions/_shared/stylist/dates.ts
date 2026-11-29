// Local date / time in a named time zone (Intl works in both Deno and browsers).

function parts(tz: string, now: Date) {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  const get = (type: string) => f.formatToParts(now).find((p) => p.type === type)?.value ?? '00'
  return { date: `${get('year')}-${get('month')}-${get('day')}`, minutes: Number(get('hour')) * 60 + Number(get('minute')) }
}

/** YYYY-MM-DD in the time zone. Falls back to UTC for an unknown zone. */
export function localDate(tz: string, now = new Date()): string {
  try {
    return parts(tz, now).date
  } catch {
    return parts('UTC', now).date
  }
}

/** Minutes since local midnight. */
export function localMinutes(tz: string, now = new Date()): number {
  try {
    return parts(tz, now).minutes
  } catch {
    return parts('UTC', now).minutes
  }
}

/** "07:00" or "07:00:00" → minutes since midnight. */
export function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}

/** Shift a YYYY-MM-DD date by whole days. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export type Season = 'spring' | 'summer' | 'fall' | 'winter'

/** Meteorological season for a date; flipped south of the equator. */
export function seasonFor(date: string, lat: number): Season {
  const month = Number(date.slice(5, 7))
  const north: Season = month <= 2 || month === 12 ? 'winter' : month <= 5 ? 'spring' : month <= 8 ? 'summer' : 'fall'
  if (lat >= 0) return north
  return ({ winter: 'summer', spring: 'fall', summer: 'winter', fall: 'spring' } as const)[north]
}
