import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'

import { Spinner, ToastProvider } from './components/ui'
import { ApiError, useMe } from './lib/api'
import { FocusFlow } from './pages/FocusFlow'
import { WaterEffect } from './components/WaterEffect'
import { Landing } from './pages/Landing'
import { Settings } from './pages/Settings'
import { SetupNeeded, SignIn } from './pages/SignIn'

const client = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 15_000 } } })

function Gate() {
  const me = useMe()
  if (me.isLoading) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner />
      </div>
    )
  }
  if (me.error instanceof ApiError && me.error.status === 401) return <SignIn />
  if (me.error) return <SetupNeeded message={me.error.message} />
  return (
    <Routes>
      <Route path="/" element={<FocusFlow />} />
      <Route path="settings" element={<Settings />} />
      <Route path="*" element={<Navigate to="/app" replace />} />
    </Routes>
  )
}

export function App() {
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>
        <WaterEffect />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/app/*" element={<Gate />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  )
}