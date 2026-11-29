import { Page } from '../../components/Page'
import { supabase } from '../../lib/supabase'
import { useSession } from '../auth/auth-context'

export function SettingsPage() {
  const session = useSession()
  return (
    <Page title="Settings">
      <p className="text-stone-600">
        Signed in as <span className="font-medium text-stone-900">{session.user.email}</span>
      </p>
      <button
        type="button"
        onClick={() => void supabase.auth.signOut()}
        className="mt-6 rounded-xl border border-stone-300 bg-white px-4 py-3 font-medium"
      >
        Sign out
      </button>
    </Page>
  )
}
