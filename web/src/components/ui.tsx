import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'

export const inputClass =
  'w-full min-w-0 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-base outline-none focus:border-stone-900'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'
const variants: Record<Variant, string> = {
  primary: 'bg-stone-900 text-white',
  secondary: 'border border-stone-300 bg-white text-stone-900',
  danger: 'border border-red-200 bg-white text-red-700',
  ghost: 'text-stone-600',
}
const buttonBase = 'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-medium disabled:opacity-50'

export function Button({ variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type="button" className={`${buttonBase} ${variants[variant]} ${className}`} {...props} />
}

export function ButtonLink({ variant = 'primary', className = '', ...props }: LinkProps & { variant?: Variant }) {
  return <Link className={`${buttonBase} ${variants[variant]} ${className}`} {...props} />
}

export function Field({ label, error, children, hint }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    // min-w-0: let grid columns shrink below their content's intrinsic width (iOS date inputs).
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-sm font-medium text-stone-700">{label}</span>
      {children}
      {hint && <span className="text-xs text-stone-500">{hint}</span>}
      {error && <span className="text-sm text-red-700">{error}</span>}
    </div>
  )
}

export function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm whitespace-nowrap ${
        selected ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-300 bg-white text-stone-700'
      }`}
    >
      {children}
    </button>
  )
}

export function Swatch({ color, className = 'h-3.5 w-3.5' }: { color: string; className?: string }) {
  return <span className={`inline-block shrink-0 rounded-full border border-stone-300 ${className}`} style={{ background: color }} />
}

/** 1–5 segmented control with a description of the selected value. */
export function ScaleInput({ value, onChange, labels }: { value: number; onChange: (v: number) => void; labels: Record<number, string> }) {
  return (
    <div>
      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={value === n}
            onClick={() => onChange(n)}
            className={`rounded-lg border py-2 text-sm font-medium ${
              value === n ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-300 bg-white'
            }`}
          >
            {n}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-xs text-stone-500">{labels[value]}</p>
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-stone-300 p-6 text-center text-stone-600">{children}</div>
}

export function ErrorText({ error }: { error: unknown }) {
  if (!error) return null
  return <p className="text-sm text-red-700">{error instanceof Error ? error.message : String(error)}</p>
}
