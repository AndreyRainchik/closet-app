// Web Push (VAPID, RFC 8291) to every device a user subscribed. Text-only payloads.
import { type SupabaseClient, webpush } from './deps.ts'

export type PushPayload = { title: string; body: string; url?: string; tag?: string }

let server: Promise<webpush.ApplicationServer> | null = null

function appServer(): Promise<webpush.ApplicationServer> {
  server ??= (async () => {
    const raw = Deno.env.get('VAPID_KEYS_JSON')
    const subject = Deno.env.get('VAPID_SUBJECT')
    if (!raw || !subject) throw new Error('Missing function secrets VAPID_KEYS_JSON / VAPID_SUBJECT')
    const vapidKeys = await webpush.importVapidKeys(JSON.parse(raw))
    return webpush.ApplicationServer.new({ contactInformation: subject, vapidKeys })
  })()
  return server
}

/**
 * Send to all of a user's devices. Subscriptions the push service reports as gone are deleted.
 * `admin` must be the service-role client; queries filter by user_id explicitly.
 */
export async function pushToUser(admin: SupabaseClient, userId: string, payload: PushPayload) {
  const { data: subs, error } = await admin
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .eq('user_id', userId)
  if (error) throw new Error(error.message)
  if (!subs?.length) return { sent: 0, failed: 0, removed: 0 }

  const as = await appServer()
  let sent = 0
  let failed = 0
  let removed = 0
  for (const s of subs) {
    try {
      await as
        .subscribe({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } })
        .pushTextMessage(JSON.stringify(payload), { ttl: 6 * 60 * 60, urgency: webpush.Urgency.Normal, topic: payload.tag })
      sent++
      await admin.from('push_subscriptions').update({ last_success_at: new Date().toISOString() }).eq('id', s.id)
    } catch (err) {
      if (err instanceof webpush.PushMessageError && err.isGone()) {
        await admin.from('push_subscriptions').delete().eq('id', s.id)
        removed++
      } else {
        failed++
        console.error('push failed', s.endpoint.slice(0, 60), err instanceof Error ? err.message : err)
      }
    }
  }
  return { sent, failed, removed }
}
