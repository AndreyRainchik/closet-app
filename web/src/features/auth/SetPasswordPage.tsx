import { useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import { buttonClass, inputClass, MIN_PASSWORD_LENGTH } from './ui'

/** Shown after opening a password-reset link. */
export function SetPasswordPage() {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.updateUser({ password })
    // On success USER_UPDATED moves auth to signed-in and the app renders.
    if (error) {
      setError(error.message)
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-full max-w-sm flex-col justify-center px-6">
      <h1 className="text-2xl font-semibold">Set a new password</h1>
      <p className="mt-2 text-sm text-stone-600">
        Then sign in with it in the installed app if you reset from another browser.
      </p>
      <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-3">
        <input
          aria-label="New password"
          type="password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputClass}
        />
        <button type="submit" disabled={busy} className={buttonClass}>
          {busy ? 'Saving…' : 'Save password'}
        </button>
        {error && <p className="text-sm text-red-700">{error}</p>}
      </form>
    </main>
  )
}
