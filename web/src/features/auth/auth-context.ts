import type { Session } from '@supabase/supabase-js'
import { createContext, use } from 'react'

export type AuthState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'signed-in'; session: Session }
  // Opened a password-reset link: signed in, but must set a new password first.
  | { status: 'recovery'; session: Session }

export const AuthContext = createContext<AuthState>({ status: 'loading' })

export function useAuth() {
  return use(AuthContext)
}

/** The signed-in session. Only call inside routes guarded by <RequireAuth>. */
export function useSession(): Session {
  const auth = useAuth()
  if (auth.status !== 'signed-in') throw new Error('useSession called outside a signed-in route')
  return auth.session
}
