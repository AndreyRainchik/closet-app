// Generate VAPID keys for Web Push. Run once, from supabase/functions:
//   npx -y deno run _shared/push_keygen.ts
// Paste VAPID_KEYS_JSON into supabase/.env.local (function secret) and
// VITE_VAPID_PUBLIC_KEY into web/.env.local and the Cloudflare build variables.
import { webpush } from './deps.ts'

const keys = await webpush.generateVapidKeys({ extractable: true })
console.log(`VAPID_KEYS_JSON='${JSON.stringify(await webpush.exportVapidKeys(keys))}'`)
console.log(`VITE_VAPID_PUBLIC_KEY=${await webpush.exportApplicationServerKey(keys)}`)
