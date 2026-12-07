import { useCallback, useEffect, useRef, useState } from 'react'
import { DEFAULT_FOCUS_GOAL, TIMER_PRESETS } from '../shared/config'

export type TimerMode = 'pomodoro' | 'deep' | 'stopwatch' | 'custom'

export interface TimerState {
  mode: TimerMode
  running: boolean
  remaining: number // seconds
  elapsed: number // seconds (for stopwatch and session)
  total: number // total duration for progress ring
  sessionsToday: number
  streak: number
  focusGoal: number // seconds
  focusToday: number // seconds
  lastSessionDate?: string
}

const STORAGE_KEY = 'focusflow-timer'

function load(): Partial<TimerState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    return JSON.parse(raw)
  } catch {
    return {}
  }
}

function save(state: Partial<TimerState>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {}
}

export function useTimer() {
  const [mode, setModeState] = useState<TimerMode>(() => (load().mode as TimerMode) ?? 'pomodoro')
  const [running, setRunning] = useState(false)
  const [remaining, setRemaining] = useState(() => {
    const l = load()
    if (l.remaining != null) return l.remaining
    return TIMER_PRESETS.pomodoro.work
  })
  const [elapsed, setElapsed] = useState(0)
  const [total, setTotal] = useState(() => (load().total as number) ?? TIMER_PRESETS.pomodoro.work)
  const [sessionsToday, setSessionsToday] = useState(() => (load().sessionsToday as number) ?? 0)
  const [streak, setStreak] = useState(() => (load().streak as number) ?? 0)
  const [lastSessionDate, setLastSessionDate] = useState(() => (load().lastSessionDate as string) ?? '')
  const [focusGoal, setFocusGoal] = useState(() => (load().focusGoal as number) ?? DEFAULT_FOCUS_GOAL)
  const [focusToday, setFocusToday] = useState(() => (load().focusToday as number) ?? 0)

  const intervalRef = useRef<number | null>(null)

  const persist = useCallback(() => {
    save({ mode, remaining, total, sessionsToday, streak, focusGoal, focusToday, lastSessionDate })
  }, [mode, remaining, total, sessionsToday, streak, focusGoal, focusToday, lastSessionDate])

  useEffect(() => {
    persist()
  }, [persist])

  const tick = useCallback(() => {
    if (mode === 'stopwatch') {
      setElapsed((e) => e + 1)
      setFocusToday((f) => f + 1)
    } else {
      setRemaining((r) => {
        if (r <= 1) {
          // session complete
          setRunning(false)
          setSessionsToday((s) => s + 1)
          setFocusToday((f) => f + total)
          // update streak
          const today = new Date().toISOString().slice(0, 10)
          setLastSessionDate((prev) => {
            if (prev === today) return prev
            const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
            setStreak((st) => (prev === yesterday || prev === '' ? st + 1 : 1))
            return today
          })
          // play a subtle beep via AudioContext if available
          try {
            const Ctor = (window as any).AudioContext || (window as any).webkitAudioContext
            const ctx = new Ctor()
            const osc = ctx.createOscillator()
            const g = ctx.createGain()
            osc.frequency.value = 880
            g.gain.value = 0.1
            osc.connect(g)
            g.connect(ctx.destination)
            osc.start()
            osc.stop(ctx.currentTime + 0.15)
          } catch {}
          return 0
        }
        return r - 1
      })
    }
  }, [mode, total])

  useEffect(() => {
    if (running) {
      intervalRef.current = window.setInterval(tick, 1000)
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [running, tick])

  const setMode = useCallback((m: TimerMode) => {
    setModeState(m)
    setRunning(false)
    setElapsed(0)
    if (m === 'pomodoro') {
      setRemaining(TIMER_PRESETS.pomodoro.work)
      setTotal(TIMER_PRESETS.pomodoro.work)
    } else if (m === 'deep') {
      setRemaining(TIMER_PRESETS.deep.work)
      setTotal(TIMER_PRESETS.deep.work)
    } else if (m === 'stopwatch') {
      setRemaining(0)
      setTotal(0)
    }
  }, [])

  const setCustom = useCallback((work: number) => {
    setModeState('custom')
    setRunning(false)
    setElapsed(0)
    setRemaining(work)
    setTotal(work)
  }, [])

  const start = useCallback(() => setRunning(true), [])
  const pause = useCallback(() => setRunning(false), [])
  const reset = useCallback(() => {
    setRunning(false)
    setElapsed(0)
    if (mode === 'pomodoro') {
      setRemaining(TIMER_PRESETS.pomodoro.work)
      setTotal(TIMER_PRESETS.pomodoro.work)
    } else if (mode === 'deep') {
      setRemaining(TIMER_PRESETS.deep.work)
      setTotal(TIMER_PRESETS.deep.work)
    } else if (mode === 'stopwatch') {
      setRemaining(0)
      setTotal(0)
    }
  }, [mode])

  const toggle = useCallback(() => {
    setRunning((r) => !r)
  }, [])

  const resetProgress = useCallback(() => {
    setRunning(false)
    setElapsed(0)
    setSessionsToday(0)
    setStreak(0)
    setFocusToday(0)
    setLastSessionDate('')
    if (mode === 'pomodoro') {
      setRemaining(TIMER_PRESETS.pomodoro.work)
      setTotal(TIMER_PRESETS.pomodoro.work)
    } else if (mode === 'deep') {
      setRemaining(TIMER_PRESETS.deep.work)
      setTotal(TIMER_PRESETS.deep.work)
    } else if (mode === 'stopwatch') {
      setRemaining(0)
      setTotal(0)
    }
  }, [mode])

  // keyboard space
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.code === 'Space' && (e.target as HTMLElement)?.tagName !== 'INPUT' && (e.target as HTMLElement)?.tagName !== 'TEXTAREA') {
        e.preventDefault()
        toggle()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [toggle])

  return {
    mode,
    running,
    remaining,
    elapsed,
    total,
    sessionsToday,
    streak,
    focusGoal,
    focusToday,
    setMode,
    setCustom,
    start,
    pause,
    reset,
    toggle,
    setFocusGoal,
    setStreak,
    resetProgress,
  }
}