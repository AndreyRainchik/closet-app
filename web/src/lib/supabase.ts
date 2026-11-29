import { createClient } from '@supabase/supabase-js'
import type { Database, Enums, Tables, TablesInsert, TablesUpdate } from './database.types'
import { env } from './env'

export const supabase = createClient<Database>(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    // Email links (sign-up confirmation, password reset) land back on the app with the
    // session in the URL. Implicit flow, not PKCE: on iOS those links open in Safari, which
    // doesn't have the PKCE verifier stored by the installed home-screen app.
    detectSessionInUrl: true,
    flowType: 'implicit',
  },
})

// Row types, so features never touch the raw generated Database type.
export type Item = Tables<'items'>
export type ItemInsert = TablesInsert<'items'>
export type ItemUpdate = TablesUpdate<'items'>
export type Outfit = Tables<'outfits'>
export type OutfitItem = Tables<'outfit_items'>
export type WearLog = Tables<'wear_log'>
export type DailyPick = Tables<'daily_picks'>
export type Trip = Tables<'trips'>
export type PackingItem = Tables<'packing_items'>
export type Profile = Tables<'profile'>

export type ItemStatus = Enums<'item_status'>
export type OutfitSlot = Enums<'outfit_slot'>
export type OutfitSource = Enums<'outfit_source'>
export type PickFeedback = Enums<'pick_feedback'>
export type Units = Enums<'units'>

export type PhotoBucket = 'originals' | 'cutouts' | 'thumbs'

/** Throws on a Supabase error, otherwise returns the data (typed as the success branch). */
export function unwrap<R extends { data: unknown; error: { message: string } | null }>(
  result: R,
): Extract<R, { error: null }>['data'] {
  if (result.error) throw new Error(result.error.message)
  return result.data
}

/** Storage path for an item photo. RLS requires the first folder to be the user's id. */
export function photoPath(userId: string, itemId: string, ext: string): string {
  return `${userId}/${itemId}.${ext}`
}

/** Short-lived URL for a private photo. */
export async function signedPhotoUrl(bucket: PhotoBucket, path: string, expiresIn = 3600) {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, expiresIn)
  if (error) throw new Error(error.message)
  return data.signedUrl
}
