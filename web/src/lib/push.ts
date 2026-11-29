import { env } from './env'
import { supabase } from './supabase'

export type PushSupport =
  | { ok: true }
  | { ok: false; reason: 'not-configured' | 'unsupported' | 'needs-install' | 'denied' }

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

export function pushSupport(): PushSupport {
  if (!env.VITE_VAPID_PUBLIC_KEY) return { ok: false, reason: 'not-configured' }
  // iOS only offers Web Push to apps added to the Home Screen.
  if (isIOS() && !isStandalone()) return { ok: false, reason: 'needs-install' }
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return { ok: false, reason: 'unsupported' }
  }
  if (Notification.permission === 'denied') return { ok: false, reason: 'denied' }
  return { ok: true }
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4)
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!('serviceWorker' in navigator)) return null
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription()) ?? null
}

/** Ask permission (must run from a tap), subscribe this device, and store it. */
export async function enablePush(): Promise<void> {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('Notifications were not allowed')
  const reg = await navigator.serviceWorker.ready
  let sub: PushSubscription
  try {
    sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(env.VITE_VAPID_PUBLIC_KEY!) }))
  } catch (err) {
    throw new Error(explainSubscribeError(err))
  }
  const json = sub.toJSON()
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) throw new Error('Browser returned an incomplete subscription')
  const { error } = await supabase.from('push_subscriptions').upsert(
    { endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth, user_agent: navigator.userAgent.slice(0, 200) },
    { onConflict: 'endpoint' },
  )
  if (error) throw new Error(error.message)
}

/** Turn the browser's subscribe() failure into something actionable. */
export function explainSubscribeError(err: unknown): string {
  const name = err instanceof DOMException ? err.name : ''
  const message = err instanceof Error ? err.message : String(err)
  if (name === 'AbortError' || /push service/i.test(message)) {
    return (
      'This browser couldn’t reach its push service. In Brave, turn on “Use Google services for push messaging” ' +
      '(Settings → Privacy and security) and restart; elsewhere, check that a VPN, firewall or ad blocker isn’t ' +
      'blocking it, and that this isn’t a private window. On iPhone, use the app from your Home Screen. ' +
      `(${message})`
    )
  }
  if (name === 'InvalidStateError') {
    return `This device already has a subscription from an older key. Turn notifications off for this site in the browser settings, then try again. (${message})`
  }
  if (name === 'InvalidAccessError') return `The app’s push key is invalid; check VITE_VAPID_PUBLIC_KEY. (${message})`
  if (name === 'NotAllowedError') return 'Notifications are blocked for this app. Allow them in your browser or device settings.'
  return `Couldn’t turn on notifications: ${message}`
}

export async function disablePush(): Promise<void> {
  const sub = await currentSubscription()
  if (!sub) return
  await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
  await sub.unsubscribe()
}

export async function sendTestPush(): Promise<{ sent: number }> {
  const { data, error } = await supabase.functions.invoke<{ sent: number }>('daily-pick', { body: { mode: 'test-push' } })
  if (error) throw new Error(error.message)
  return data ?? { sent: 0 }
}
