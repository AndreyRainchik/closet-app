import { useLocation, useNavigate } from 'react-router'

/** True when there's an in-app page to go back to (not a direct link, reload or notification tap). */
export function useCanGoBack(): boolean {
  return useLocation().key !== 'default'
}

/** Go back to the previous view (keeping its filters and scroll), or to `fallback` if there's none. */
export function useGoBack(fallback: string): () => void {
  const navigate = useNavigate()
  const canGoBack = useCanGoBack()
  return () => (canGoBack ? navigate(-1) : navigate(fallback, { replace: true }))
}
