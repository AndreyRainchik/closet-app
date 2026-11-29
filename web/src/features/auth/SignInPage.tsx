import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router'
import { supabase } from '../../lib/supabase'
import { useAuth } from './auth-context'

type Phase =
  | { kind: 'email' }
  | { kind: 'sending' }
  | { kind: 'code'; email: string }
  | { kind: 'verifying'; email: string }

const inputClass =
  'rounded-xl border border-stone-300 bg-white px-4 py-3 text-base outline-none focus:border-stone-900'
const buttonClass = 'rounded-xl bg-stone-900 px-4 py-3 font-medium text-white disabled:opacity-50'

/**
 * Email sign-in. Supabase sends one email with both a magic link and a one-time code.
 * The link works in a normal browser tab. The code is for the installed iOS PWA: links
 * from Mail open in Safari, whose storage is separate from the home-screen app.
 */
export function SignInPage() {
  const auth = useAuth()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [phase, setPhase] = useState<Phase>({ kind: 'email' })
  const [error, setError] = useState<string | null>(null)

  if (auth.status === 'signed-in') return <Navigate to="/" replace />

  async function sendEmail(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setPhase({ kind: 'sending' })
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin },
    })
    if (error) {
      setError(error.message)
      setPhase({ kind: 'email' })
    } else {
      setPhase({ kind: 'code', email })
    }
  }

  async function verifyCode(e: FormEvent, email: string) {
    e.preventDefault()
    setError(null)
    setPhase({ kind: 'verifying', email })
    const { error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'email' })
    if (error) {
      setError(error.message)
      setPhase({ kind: 'code', email })
    }
    // On success onAuthStateChange flips auth to signed-in and we redirect.
  }

  return (
    <main className="mx-auto flex min-h-full max-w-sm flex-col justify-center px-6">
      <img src="/logo.svg" alt="" className="mb-6 h-16 w-16" />
      <h1 className="text-2xl font-semibold">Closet</h1>

      {phase.kind === 'email' || phase.kind === 'sending' ? (
        <form onSubmit={sendEmail} className="mt-6 flex flex-col gap-3">
          <label htmlFor="email" className="text-sm text-stone-600">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
          <button type="submit" disabled={phase.kind === 'sending'} className={buttonClass}>
            {phase.kind === 'sending' ? 'Sending…' : 'Email me a sign-in link'}
          </button>
        </form>
      ) : (
        <form onSubmit={(e) => verifyCode(e, phase.email)} className="mt-6 flex flex-col gap-3">
          <p className="text-stone-600">
            Sent to <span className="font-medium text-stone-900">{phase.email}</span>. Tap the link, or enter the
            code from the email here.
          </p>
          <input
            aria-label="Code from email"
            required
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6,10}"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className={`${inputClass} tracking-widest`}
          />
          <button type="submit" disabled={phase.kind === 'verifying'} className={buttonClass}>
            {phase.kind === 'verifying' ? 'Checking…' : 'Sign in'}
          </button>
          <button
            type="button"
            onClick={() => {
              setCode('')
              setPhase({ kind: 'email' })
            }}
            className="text-sm text-stone-500"
          >
            Use a different email
          </button>
        </form>
      )}
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
    </main>
  )
}
