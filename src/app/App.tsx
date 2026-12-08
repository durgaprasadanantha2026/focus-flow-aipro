import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'

import { useState, useEffect } from 'react'

import { Spinner, ToastProvider } from './components/ui'
import { ApiError, useMe } from './lib/api'
import { FocusFlow } from './pages/FocusFlow'
import { WaterEffect } from './components/WaterEffect'
import { Landing } from './pages/Landing'
import { Settings } from './pages/Settings'
import { SetupNeeded, SignIn } from './pages/SignIn'
import { BubbleTransition } from './components/BubbleTransition'
import { PeelTransition } from './components/PeelTransition'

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
  const [bubbleKey, setBubbleKey] = useState(0)
  const [peelKey, setPeelKey] = useState(0)

  useEffect(() => {
    const bubbleId = setTimeout(() => setBubbleKey((prev: number) => prev + 1), 100)
    return () => clearTimeout(bubbleId)
  }, [])

  useEffect(() => {
    const peelId = setTimeout(() => setPeelKey((prev: number) => prev + 1), 200)
    return () => clearTimeout(peelId)
  }, [])

  useEffect(() => {
    let lastTheme = localStorage.getItem('theme')
    const check = () => {
      const current = localStorage.getItem('theme')
      if (current !== lastTheme) {
        setBubbleKey((prev: number) => prev + 1)
        setPeelKey((prev: number) => prev + 1)
        lastTheme = current
      }
      requestAnimationFrame(check)
    }
    const id = requestAnimationFrame(check)
    return () => cancelAnimationFrame(id)
  }, [])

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
        <BubbleTransition animate={true} key={bubbleKey} />
        <PeelTransition fromLight={true} key={peelKey} />
      </ToastProvider>
    </QueryClientProvider>
  )
}