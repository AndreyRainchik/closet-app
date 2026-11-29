// Daily outfit picks.
//   { mode: "cron" }       — from pg_cron with the x-cron-secret header: make picks (and push)
//                            for every user with automatic picks on whose local pick time has
//                            passed and who has none today.
//   { mode: "generate" }   — signed-in user: make (or remake) today's picks now.
//   { mode: "test-push" }  — signed-in user: send a test notification to their devices.
// Deployed with --no-verify-jwt so cron can call it; user modes verify the JWT here.
import { makeDailyPick, pushText } from '../_shared/dailyPick.ts'
import { z } from '../_shared/deps.ts'
import { HttpError, json, serve } from '../_shared/http.ts'
import { pushToUser } from '../_shared/push.ts'
import { localDate, localMinutes, timeToMinutes } from '../_shared/stylist/dates.ts'
import { adminClient, userClient } from '../_shared/supabase.ts'

const Body = z.object({ mode: z.enum(['cron', 'generate', 'test-push']) })

function cronAuthorized(req: Request): boolean {
  const expected = Deno.env.get('CRON_SECRET')
  const got = req.headers.get('x-cron-secret')
  if (!expected || !got || expected.length !== got.length) return false
  let diff = 0
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ got.charCodeAt(i)
  return diff === 0
}

async function runCron() {
  const admin = adminClient()
  const { data: profiles, error } = await admin
    .from('profile')
    .select('user_id, timezone, pick_time, notify')
    .not('home_lat', 'is', null)
    .eq('auto_pick', true)
  if (error) throw new Error(error.message)

  const now = new Date()
  const results: Record<string, string> = {}
  for (const p of profiles ?? []) {
    if (localMinutes(p.timezone, now) < timeToMinutes(p.pick_time)) continue
    const date = localDate(p.timezone, now)
    const { data: existing } = await admin.from('daily_picks').select('id').eq('user_id', p.user_id).eq('date', date).maybeSingle()
    if (existing) continue
    try {
      const made = await makeDailyPick(admin, admin, p.user_id, now)
      const pushed = p.notify ? await pushToUser(admin, p.user_id, { ...pushText(made), url: '/', tag: 'daily-pick' }) : null
      results[p.user_id] = `picked ${made.picks.length}${pushed ? `, pushed ${pushed.sent}` : ''}`
    } catch (err) {
      results[p.user_id] = `error: ${err instanceof Error ? err.message : String(err)}`
      console.error('daily pick failed', p.user_id, err)
    }
  }
  return results
}

serve(async (req) => {
  if (req.method !== 'POST') throw new HttpError(405, 'POST only')
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) throw new HttpError(400, 'Body must be { mode: "cron" | "generate" | "test-push" }')

  if (parsed.data.mode === 'cron') {
    if (!cronAuthorized(req)) throw new HttpError(401, 'Bad cron secret')
    return json({ ok: true, results: await runCron() })
  }

  const { db, userId } = await userClient(req)
  if (parsed.data.mode === 'test-push') {
    const r = await pushToUser(adminClient(), userId, { title: 'Closet', body: 'Notifications work. Your outfit picks will arrive here each morning.', url: '/', tag: 'test' })
    return json(r)
  }
  const made = await makeDailyPick(db, adminClient(), userId)
  return json({ pick: made.pick })
})
