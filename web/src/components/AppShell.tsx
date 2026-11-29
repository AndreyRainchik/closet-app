import { useEffect } from 'react'
import { NavLink, Outlet, ScrollRestoration } from 'react-router'
import { backfillThumbnails } from '../lib/thumbs'
import { useOnline } from './useOnline'

const tabs = [
  { to: '/', label: 'Today' },
  { to: '/closet', label: 'Closet' },
  { to: '/outfits', label: 'Outfits' },
  { to: '/trips', label: 'Trips' },
  { to: '/settings', label: 'Settings' },
]

export function AppShell() {
  const online = useOnline()
  // Once per session, after the first screen has loaded: thumbnails for items that lack one.
  useEffect(() => {
    if (!online) return
    const t = setTimeout(() => void backfillThumbnails(), 3000)
    return () => clearTimeout(t)
  }, [online])
  return (
    // The window scrolls (not an inner panel) so ScrollRestoration can put you back where you
    // were, e.g. the same spot in a filtered closet after Back from an item.
    <div className="flex min-h-full flex-col pt-[env(safe-area-inset-top)]">
      {!online && (
        <div className="sticky top-0 z-10 bg-amber-100 px-4 py-1.5 text-center text-sm text-amber-900">
          Offline. Showing what&apos;s saved on this device.
        </div>
      )}
      <main className="flex-1 pb-[calc(3rem+env(safe-area-inset-bottom))]">
        <Outlet />
      </main>
      <ScrollRestoration />
      <nav className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)]">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.to === '/'}
            className={({ isActive }) =>
              `py-3 text-center text-sm ${isActive ? 'font-semibold text-stone-900' : 'text-stone-500'}`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
