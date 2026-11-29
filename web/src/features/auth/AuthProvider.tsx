import { useEffect, useState, type ReactNode } from 'react'
import { clearSignedUrls } from '../../lib/photos'
import { supabase } from '../../lib/supabase'
import { AuthContext, type AuthState } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' })

  useEffect(() => {
    // getSession reads the persisted session from localStorage, so this works offline.
    // Only use it if no auth event has arrived first (e.g. PASSWORD_RECOVERY from a reset link).
    void supabase.auth.getSession().then(({ data }) => {
      setState((prev) =>
        prev.status !== 'loading'
          ? prev
          : data.session
            ? { status: 'signed-in', session: data.session }
            : { status: 'signed-out' },
      )
    })
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') clearSignedUrls()
      if (!session) setState({ status: 'signed-out' })
      else if (event === 'PASSWORD_RECOVERY') setState({ status: 'recovery', session })
      else setState((prev) => (prev.status === 'recovery' && event !== 'USER_UPDATED' ? prev : { status: 'signed-in', session }))
    })
    return () => data.subscription.unsubscribe()
  }, [])

  return <AuthContext value={state}>{children}</AuthContext>
}
