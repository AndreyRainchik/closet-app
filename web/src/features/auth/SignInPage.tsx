import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router'
import { supabase } from '../../lib/supabase'
import { useAuth } from './auth-context'
import { buttonClass, inputClass, linkButtonClass, MIN_PASSWORD_LENGTH } from './ui'

type Mode = 'sign-in' | 'sign-up' | 'reset'

const titles: Record<Mode, string> = {
  'sign-in': 'Sign in',
  'sign-up': 'Create account',
  reset: 'Reset password',
}

/**
 * Email + password. Signing in needs no email round-trip, so it works in the installed
 * iOS app (links from Mail open in Safari, whose storage is separate from the PWA).
 * Email is only used to confirm a new account and to reset a forgotten password.
 */
export function SignInPage() {
  const auth = useAuth()
  const [mode, setMode] = useState<Mode>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  if (auth.status !== 'loading' && auth.status !== 'signed-out') return <Navigate to="/" replace />

  function switchMode(next: Mode) {
    setMode(next)
    setError(null)
    setNotice(null)
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    const redirectTo = window.location.origin

    if (mode === 'sign-in') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError(error.message)
    } else if (mode === 'sign-up') {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: redirectTo },
      })
      if (error) setError(error.message)
      else if (!data.session) {
        setNotice(`Check ${email} for a confirmation link, then sign in here.`)
        setMode('sign-in')
      }
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
      if (error) setError(error.message)
      else setNotice(`If ${email} has an account, a reset link is on its way. Open it, set a new password, then sign in here.`)
    }
    setBusy(false)
  }

  return (
    <main className="mx-auto flex min-h-full max-w-sm flex-col justify-center px-6">
      <img src="/logo.svg" alt="" className="mb-6 h-16 w-16" />
      <h1 className="text-2xl font-semibold">{titles[mode]}</h1>

      <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-3">
        <input
          aria-label="Email"
          placeholder="Email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
        {mode !== 'reset' && (
          <input
            aria-label="Password"
            placeholder="Password"
            type="password"
            required
            minLength={mode === 'sign-up' ? MIN_PASSWORD_LENGTH : undefined}
            autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
        )}
        <button type="submit" disabled={busy} className={buttonClass}>
          {busy ? 'Please wait…' : mode === 'reset' ? 'Email me a reset link' : titles[mode]}
        </button>
        {error && <p className="text-sm text-red-700">{error}</p>}
        {notice && <p className="text-sm text-stone-700">{notice}</p>}
      </form>

      <div className="mt-6 flex justify-between">
        {mode === 'sign-in' ? (
          <>
            <button type="button" onClick={() => switchMode('sign-up')} className={linkButtonClass}>
              Create account
            </button>
            <button type="button" onClick={() => switchMode('reset')} className={linkButtonClass}>
              Forgot password?
            </button>
          </>
        ) : (
          <button type="button" onClick={() => switchMode('sign-in')} className={linkButtonClass}>
            Back to sign in
          </button>
        )}
      </div>
    </main>
  )
}
