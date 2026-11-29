// Make today's picks for one user. Works with either a user client (RLS) or the service-role
// client (cron): every query filters by user_id explicitly, and every write sets it.
import { buildRankUserPrompt } from './ai/prompts.ts'
import { getProvider, validateRanking } from './ai/index.ts'
import { logAICall } from './ai/log.ts'
import type { SupabaseClient } from './deps.ts'
import { HttpError } from './http.ts'
import { fetchDayWeather } from './openmeteo.ts'
import { type Candidate, generateCandidates, validatePicks } from './stylist/candidates.ts'
import { addDays, localDate, seasonFor } from './stylist/dates.ts'
import { type DayPlan, planDay, type StylistItem } from './stylist/rules.ts'
import { type DayWeather, describeCode, formatRange } from './stylist/weather.ts'

const ITEM_COLUMNS = 'id, name, category, subcategory, colors, pattern, material, warmth, formality, seasons, waterproof, status'

export type SavedPick = Candidate & { reason: string; source: 'ai' | 'code' }

/** What the stylist aimed for, saved with the picks so the app shows exactly what was used. */
export type PickTarget = { plan: DayPlan; warmthOffset: number; dailyFormality: number; waterproofOuter: boolean }

export type PickWeather = DayWeather & {
  relaxLevel: number
  missingRainLayer: boolean
  units: 'imperial' | 'metric'
  target: PickTarget
}

const itemLabel = (i: { name: string | null; subcategory: string | null; category: string }) =>
  i.name ?? i.subcategory ?? i.category

export function describeCandidate(c: Candidate, byId: Map<string, StylistItem>): string {
  return c.items
    .map(({ slot, item_id }) => {
      const i = byId.get(item_id)!
      const details = [
        i.material,
        i.colors.join('/'),
        i.pattern && i.pattern !== 'solid' ? i.pattern : null,
        i.waterproof ? 'waterproof' : null,
        `warmth ${i.warmth}`,
        `formality ${i.formality}`,
      ].filter(Boolean)
      return `${slot} ${itemLabel(i)} (${details.join(', ')})`
    })
    .join(' · ')
}

export function describeWeather(w: DayWeather, extra: { relaxLevel: number; missingRainLayer: boolean }): string {
  const weekday = new Date(`${w.date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })
  const parts = [
    `${weekday}, daytime: feels like ${formatRange(w.feelsLow, w.feelsHigh, 'metric')} (actual ${formatRange(w.tempLow, w.tempHigh, 'metric')})`,
    `${w.precipProb}% chance of rain${w.precipMm > 0 ? ` (${w.precipMm} mm)` : ''}`,
    `wind up to ${Math.round(w.windMax)} km/h`,
    describeCode(w.code),
  ]
  if (extra.missingRainLayer) parts.push('note: no waterproof layer in the closet fits today')
  if (extra.relaxLevel > 0) parts.push('note: few items fit today, so warmth rules were loosened')
  return parts.join(', ') + '.'
}

type HistoryRow = {
  date: string
  feedback: string | null
  chosen_index: number | null
  candidates: unknown
  reason: string | null
}

/** One line per recent day the user reacted to, for the ranking prompt. */
export function feedbackLines(rows: HistoryRow[], names: Map<string, string>): string[] {
  const nameOf = (id: string) => names.get(id) ?? 'a removed item'
  return rows
    .filter((r) => r.feedback)
    .map((r) => {
      const picks = Array.isArray(r.candidates) ? (r.candidates as { items?: { item_id: string }[]; swapped?: { slot: string; from: string; to: string }[] }[]) : []
      const chosen = r.chosen_index != null ? picks[r.chosen_index] : undefined
      const outfit = chosen?.items?.map((x) => nameOf(x.item_id)).join(', ')
      let line: string
      if (r.feedback === 'worn') line = `wore ${outfit ?? 'a pick'} as suggested`
      else if (r.feedback === 'swapped') {
        const swaps = (chosen?.swapped ?? []).map((s) => `${s.slot} ${nameOf(s.from)} → ${nameOf(s.to)}`).join('; ')
        line = `wore ${outfit ?? 'a pick'} but swapped ${swaps || 'a piece'}`
      } else if (r.feedback === 'liked') line = `liked ${outfit ?? 'a pick'}`
      else line = 'skipped all picks'
      return `${r.date}: ${line}${r.reason ? ` (said: "${r.reason.replace(/[<>"]/g, '').slice(0, 120)}")` : ''}`
    })
}

export type MakePickResult = { pick: Record<string, unknown>; picks: SavedPick[]; weather: PickWeather; names: Map<string, string> }

export async function makeDailyPick(db: SupabaseClient, admin: SupabaseClient, userId: string, now = new Date()): Promise<MakePickResult> {
  const { data: profile, error: pErr } = await db.from('profile').select('*').eq('user_id', userId).single()
  if (pErr) throw new Error(pErr.message)
  if (profile.home_lat == null || profile.home_lon == null) {
    throw new HttpError(400, 'Set your home location in Settings first')
  }
  const date = localDate(profile.timezone, now)
  const day = await fetchDayWeather(profile.home_lat, profile.home_lon, profile.timezone, date)

  const [{ data: items, error: iErr }, { data: wear }, { data: history }] = await Promise.all([
    db.from('items').select(ITEM_COLUMNS).eq('user_id', userId).eq('status', 'available'),
    db.from('wear_log').select('date, item_ids').eq('user_id', userId).gte('date', addDays(date, -14)).lt('date', date),
    db
      .from('daily_picks')
      .select('date, feedback, chosen_index, candidates, reason')
      .eq('user_id', userId)
      .lt('date', date)
      .gte('date', addDays(date, -14))
      .order('date', { ascending: false }),
  ])
  if (iErr) throw new Error(iErr.message)
  const closet = (items ?? []) as StylistItem[]

  const daysSinceWorn: Record<string, number> = {}
  for (const w of wear ?? []) {
    const days = Math.round((Date.parse(date) - Date.parse(w.date)) / 86_400_000)
    for (const id of w.item_ids as string[]) daysSinceWorn[id] = Math.min(daysSinceWorn[id] ?? Infinity, days)
  }

  const season = seasonFor(date, profile.home_lat)
  const plan = planDay(day, profile.warmth_offset, season)
  const gen = generateCandidates(
    { items: closet, plan, daysSinceWorn, dailyFormality: profile.daily_formality },
    (relax) => planDay(day, profile.warmth_offset, season, relax),
  )
  const weather: PickWeather = {
    ...day,
    relaxLevel: gen.relaxLevel,
    missingRainLayer: gen.missingRainLayer,
    units: profile.units,
    target: {
      plan: gen.plan,
      warmthOffset: profile.warmth_offset,
      dailyFormality: profile.daily_formality,
      waterproofOuter: gen.waterproofOuter,
    },
  }
  const byId = new Map(closet.map((i) => [i.id, i]))

  // Names for the feedback lines, including items no longer available.
  const historyIds = new Set<string>()
  for (const h of history ?? []) {
    for (const c of (Array.isArray(h.candidates) ? h.candidates : []) as { items?: { item_id: string }[]; swapped?: { from: string; to: string }[] }[]) {
      c.items?.forEach((x) => historyIds.add(x.item_id))
      c.swapped?.forEach((s) => (historyIds.add(s.from), historyIds.add(s.to)))
    }
  }
  const names = new Map(closet.map((i) => [i.id, itemLabel(i)]))
  const missing = [...historyIds].filter((id) => !names.has(id))
  if (missing.length) {
    const { data } = await db.from('items').select('id, name, subcategory, category').eq('user_id', userId).in('id', missing)
    for (const i of data ?? []) names.set(i.id, itemLabel(i))
  }

  let picks: SavedPick[] = []
  if (gen.candidates.length > 0) {
    const provider = getProvider()
    const rankInput = {
      weather: describeWeather(day, gen),
      candidates: gen.candidates.map((c) => ({ id: c.id, text: describeCandidate(c, byId) })),
      feedback: feedbackLines(history ?? [], names),
      styleNotes: profile.style_notes,
      dailyFormality: profile.daily_formality,
    }
    const started = Date.now()
    let ranking: ReturnType<typeof validateRanking>
    try {
      const result = await provider.rankOutfits(rankInput)
      ranking = validateRanking(result.value, gen.candidates.map((c) => c.id))
      await logAICall(admin, {
        userId, fn: 'daily-pick', provider: provider.name, model: result.model, durationMs: Date.now() - started,
        request: { prompt: buildRankUserPrompt(rankInput), dropped_ids: ranking.dropped }, result,
      })
    } catch (err) {
      // Taste is optional; the code ranking still gives a sensible set.
      ranking = validateRanking({ picks: [] }, gen.candidates.map((c) => c.id))
      await logAICall(admin, {
        userId, fn: 'daily-pick', provider: provider.name, model: Deno.env.get('AI_MODEL_STRONG') ?? 'unknown',
        durationMs: Date.now() - started, request: { prompt: buildRankUserPrompt(rankInput) },
        error: { message: err instanceof Error ? err.message : String(err), raw: err && typeof err === 'object' && 'raw' in err ? err.raw : undefined },
      })
    }
    const byCandidate = new Map(gen.candidates.map((c) => [c.id, c]))
    picks = ranking.picks.map((p) => ({ ...byCandidate.get(p.candidate)!, reason: p.reason, source: p.source }))

    // Re-check against the database right before saving: items exist, are the user's, and available.
    const ids = [...new Set(picks.flatMap((p) => p.items.map((x) => x.item_id)))]
    const { data: fresh } = await db.from('items').select('id, status').eq('user_id', userId).in('id', ids)
    picks = validatePicks(picks, new Map((fresh ?? []).map((i) => [i.id, i])))
  }

  const { data: saved, error: sErr } = await db
    .from('daily_picks')
    .upsert(
      {
        user_id: userId,
        date,
        candidates: picks,
        weather,
        feedback: null,
        chosen_index: null,
        chosen_outfit_id: null,
        reason: null,
      },
      { onConflict: 'user_id,date' },
    )
    .select()
    .single()
  if (sErr) throw new Error(sErr.message)
  return { pick: saved, picks, weather, names }
}

/** Notification text: weather + the top pick's items. */
export function pushText(r: MakePickResult): { title: string; body: string } {
  const w = r.weather
  const title = `Today ${formatRange(w.feelsLow, w.feelsHigh, w.units)}${w.precipProb >= 30 ? ` · ${w.precipProb}% rain` : ''}`
  const top = r.picks[0]
  const body = top
    ? top.items.map((x) => r.names.get(x.item_id) ?? x.slot).join(', ')
    : 'Nothing in your closet fits today’s weather. Open the app for details.'
  return { title, body }
}
