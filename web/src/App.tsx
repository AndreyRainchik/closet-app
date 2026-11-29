import { QueryClientProvider } from '@tanstack/react-query'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import { AppShell } from './components/AppShell'
import { AuthProvider } from './features/auth/AuthProvider'
import { RequireAuth } from './features/auth/RequireAuth'
import { SignInPage } from './features/auth/SignInPage'
import { ClosetPage } from './features/closet/ClosetPage'
import { AddItemsPage } from './features/closet/intake/AddItemsPage'
import { ReviewPage } from './features/closet/intake/ReviewPage'
import { ItemDetailPage } from './features/closet/ItemDetailPage'
import { OutfitBuilderPage } from './features/outfits/OutfitBuilderPage'
import { OutfitDetailPage } from './features/outfits/OutfitDetailPage'
import { OutfitsPage } from './features/outfits/OutfitsPage'
import { WearCalendarPage } from './features/outfits/WearCalendarPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { TodayPage } from './features/today/TodayPage'
import { TripsPage } from './features/trips/TripsPage'
import { queryClient } from './lib/queryClient'

const router = createBrowserRouter([
  { path: '/sign-in', element: <SignInPage /> },
  {
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <TodayPage /> },
      { path: 'closet', element: <ClosetPage /> },
      { path: 'closet/add', element: <AddItemsPage /> },
      { path: 'closet/review', element: <ReviewPage /> },
      { path: 'closet/:id', element: <ItemDetailPage /> },
      { path: 'outfits', element: <OutfitsPage /> },
      { path: 'outfits/new', element: <OutfitBuilderPage /> },
      { path: 'outfits/calendar', element: <WearCalendarPage /> },
      { path: 'outfits/:id', element: <OutfitDetailPage /> },
      { path: 'outfits/:id/edit', element: <OutfitBuilderPage /> },
      { path: 'trips', element: <TripsPage /> },
      { path: 'settings', element: <SettingsPage /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>
  )
}
