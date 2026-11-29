// POST { query } → up to 6 places (label, lat, lon, timezone) from Open-Meteo geocoding.
import { z } from '../_shared/deps.ts'
import { HttpError, json, serve } from '../_shared/http.ts'
import { geocode } from '../_shared/openmeteo.ts'
import { userClient } from '../_shared/supabase.ts'

const Body = z.object({ query: z.string().trim().min(2).max(100) })

serve(async (req) => {
  if (req.method !== 'POST') throw new HttpError(405, 'POST only')
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) throw new HttpError(400, 'Type at least 2 characters')
  await userClient(req)
  return json({ places: await geocode(parsed.data.query) })
})
