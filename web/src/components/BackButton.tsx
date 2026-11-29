import { useGoBack } from './useGoBack'

export function BackButton({ fallback, label = 'Back' }: { fallback: string; label?: string }) {
  const goBack = useGoBack(fallback)
  return (
    <button type="button" onClick={goBack} className="-ml-1 mb-2 inline-flex items-center gap-1 py-1 text-sm text-stone-600">
      <span aria-hidden className="text-lg leading-none">‹</span>
      {label}
    </button>
  )
}
