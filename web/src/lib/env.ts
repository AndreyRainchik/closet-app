import { z } from 'zod'

const EnvSchema = z.object({
  VITE_SUPABASE_URL: z.url(),
  VITE_SUPABASE_ANON_KEY: z.string().min(1),
  VITE_VAPID_PUBLIC_KEY: z.string().optional(),
})

const parsed = EnvSchema.safeParse(import.meta.env)

if (!parsed.success) {
  throw new Error(
    `Missing or invalid env vars. Copy web/.env.example to web/.env.local.\n${z.prettifyError(parsed.error)}`,
  )
}

export const env = parsed.data
