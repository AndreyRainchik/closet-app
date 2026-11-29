import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from './auth-context'

export function RequireAuth({ children }: { children: ReactNode }) {
  const auth = useAuth()
  if (auth.status === 'loading') return null
  if (auth.status === 'signed-out') return <Navigate to="/sign-in" replace />
  return children
}
