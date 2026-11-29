import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type Profile, supabase, unwrap } from '../../lib/supabase'

export const profileKey = ['profile'] as const

export function useProfile() {
  return useQuery({
    queryKey: profileKey,
    queryFn: async () => unwrap(await supabase.from('profile').select('*').single()),
  })
}

export function useUpdateProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (patch: Partial<Omit<Profile, 'user_id' | 'created_at' | 'updated_at'>>) => {
      const { data: auth } = await supabase.auth.getUser()
      return unwrap(await supabase.from('profile').update(patch).eq('user_id', auth.user!.id).select().single())
    },
    onSuccess: (p) => qc.setQueryData(profileKey, p),
  })
}

export type Place = { label: string; lat: number; lon: number; timezone: string }

export async function searchPlaces(query: string): Promise<Place[]> {
  const { data, error } = await supabase.functions.invoke<{ places: Place[] }>('geocode', { body: { query } })
  if (error) throw new Error(error.message)
  return data?.places ?? []
}
