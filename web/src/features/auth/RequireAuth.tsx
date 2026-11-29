import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from './auth-context'
import { SetPasswordPage } from './SetPasswordPage'

export function RequireAuth({ children }: { children: ReactNode }) {
  const auth = useAuth()
  if (auth.status === 'loading') return null
  if (auth.status === 'signed-out') return <Navigate to="/sign-in" replace />
  if (auth.status === 'recovery') return <SetPasswordPage />
  return children
}
