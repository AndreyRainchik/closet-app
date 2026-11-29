// POST { draft_id } → tags the draft's photo with the configured AI provider.
// Saves the tags on the draft (status 'ready') for the user to review; never creates an item.
import { z } from '../_shared/deps.ts'
import { HttpError, json, serve } from '../_shared/http.ts'
import { adminClient, userClient } from '../_shared/supabase.ts'
import { tagDraft } from '../_shared/tagging.ts'

const Body = z.object({ draft_id: z.uuid() })

serve(async (req) => {
  if (req.method !== 'POST') throw new HttpError(405, 'POST only')
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) throw new HttpError(400, 'Body must be { draft_id: uuid }')

  const { db, userId } = await userClient(req)
  const outcome = await tagDraft(db, adminClient(), userId, parsed.data.draft_id)
  return json(outcome, outcome.status === 'ready' ? 200 : 502)
})
