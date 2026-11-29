import { NavLink, Outlet } from 'react-router'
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
  return (
    <div className="flex h-full flex-col pt-[env(safe-area-inset-top)]">
      {!online && (
        <div className="bg-amber-100 px-4 py-1.5 text-center text-sm text-amber-900">
          Offline. Showing what&apos;s saved on this device.
        </div>
      )}
      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>
      <nav className="grid grid-cols-5 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)]">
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
