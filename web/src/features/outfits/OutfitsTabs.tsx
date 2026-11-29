import { NavLink } from 'react-router'

export function OutfitsTabs() {
  const cls = ({ isActive }: { isActive: boolean }) =>
    `flex-1 rounded-lg py-1.5 text-center text-sm ${isActive ? 'bg-white font-medium shadow-sm' : 'text-stone-600'}`
  return (
    <div className="flex gap-1 rounded-xl bg-stone-200 p-1">
      <NavLink to="/outfits" end className={cls}>
        Saved
      </NavLink>
      <NavLink to="/outfits/calendar" className={cls}>
        Wear log
      </NavLink>
    </div>
  )
}
