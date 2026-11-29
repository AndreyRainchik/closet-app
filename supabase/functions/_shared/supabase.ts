import { createClient, type SupabaseClient } from './deps.ts'
import { HttpError } from './http.ts'

const url = () => Deno.env.get('SUPABASE_URL')!

/**
 * A client acting as the calling user (RLS applies), plus their user id.
 * Throws 401 if the request has no valid user JWT.
 */
export async function userClient(req: Request): Promise<{ db: SupabaseClient; userId: string }> {
  const authorization = req.headers.get('Authorization')
  if (!authorization) throw new HttpError(401, 'Missing Authorization header')
  const db = createClient(url(), Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  })
  const { data, error } = await db.auth.getUser(authorization.replace(/^Bearer\s+/i, ''))
  if (error || !data.user) throw new HttpError(401, 'Not signed in')
  return { db, userId: data.user.id }
}

/** Service-role client: bypasses RLS. Only for writes users may not make themselves (ai_log). */
export function adminClient(): SupabaseClient {
  return createClient(url(), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
}
