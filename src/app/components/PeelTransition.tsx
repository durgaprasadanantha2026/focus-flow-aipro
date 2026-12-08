import { useEffect, useState } from 'react'

export function PeelTransition({ fromLight }: { fromLight: boolean }) {
  // Shared state for the peel progress (0 = idle, 1 = fully peeled)
  const [progress, setProgress] = useState(0)

  // Animation loop – runs once on mount
  useEffect(() => {
    // respect reduced‑motion preference
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setProgress(0)
      return
    }
    let startTime: number | null = null
    function animate(now: number) {
      if (!startTime) startTime = now
      const elapsed = now - startTime
      const p = Math.min(elapsed / 600, 1) // 0.6 s duration
      setProgress(p)
      if (p < 1) {
        requestAnimationFrame(animate)
      } else {
        // reset after finish so a new theme toggle can restart
        setProgress(0)
        startTime = null
      }
    }
    requestAnimationFrame(animate)
    return () => {
      // cleanup on unmount
      setProgress(0)
    }
  }, [fromLight])

  // Apply the 3D peel transform using a CSS custom property
  const peelProgress = progress // 0‑1
  // We'll set a CSS variable on the root; the CSS below reads it.
  useEffect(() => {
    ;(document.documentElement.style as any).setProperty('--peel-progress', peelProgress.toString())
    return () => {
      ;(document.documentElement.style as any).setProperty('--peel-progress', '0')
    }
  }, [peelProgress])

  // The element that looks like a sticky note peeling away
  const noteStyle: React.CSSProperties = {
    // The note is full‑screen; the peel is purely a 3D rotation.
    // The CSS variable --peel-progress drives the rotation.
    transform: `rotateY(${(fromLight ? -1 : 1) * 90 * peelProgress}deg)`,
    transition: 'transform 0.6s ease-out',
    // Keep it in the stack but out of pointer events
    position: 'fixed',
    inset: 0,
    pointerEvents: 'none',
    zIndex: 1000,
    // Ensure a 3D rendering context
    backfaceVisibility: 'hidden',
  }

  return <div style={noteStyle} />
}