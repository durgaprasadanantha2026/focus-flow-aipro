import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'

type Bubble = { x: number; y: number; r: number; opacity: number }

export function BubbleTransition({ animate }: { animate: boolean }) {
  const reduced = useReducedMotion()
  const [bubbles, setBubbles] = useState<Bubble[]>([])

  useEffect(() => {
    if (!animate || reduced) return

    // create initial bubbles positioned at the bottom of the screen
    const init = () =>
      Array.from({ length: 6 }).map(() => ({
        x: Math.random() * 100,
        y: 90,
        r: 3 + Math.random() * 4,
        opacity: 0.5 + Math.random() * 0.5,
      }))
    setBubbles(init())

    // animate each bubble rising and fading
    const ids: NodeJS.Timeout[] = []
    bubbles.forEach(() => {
      const id = setInterval(() => {
        // iterate over remaining bubbles; we'll just shift the whole set upward each tick
      }, 20)
      ids.push(id)
    })

    // Instead of per‑bubble intervals, we animate the whole group by updating y‑positions each frame.
    const start = performance.now()
    const tick = () => {
      const now = performance.now()
      const progress = (now - start) / 1200 // 1.2 s total
      if (progress >= 1) {
        setBubbles([])
        return
      }
      // move every bubble upward and fade out
      setBubbles((prev) =>
        prev.map((b) => ({
          ...b,
          y: b.y - (1 + Math.random()) * progress * 30, // rise
          opacity: b.opacity * (1 - progress),
        }))
      )
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)

    return () => {
      ids.forEach((id) => clearInterval(id))
    }
  }, [animate, reduced])

  // if reduced motion or not animating, render nothing
  if (reduced || !animate) return null

  return (
    <motion.div
      className="fixed inset-0 pointer-events-none overflow-hidden"
      style={{}}
    >
      {bubbles.map((b, i) => (
        <motion.circle
          key={i}
          cx={b.x * (window.innerWidth / 100)}
          cy={b.y * (window.innerHeight / 100)}
          r={b.r}
          fill="hsl(var(--color-accent))"
          style={{ opacity: b.opacity }}
          animate={{ y: 0, opacity: 0 }}
          transition={{ duration: 1.2, ease: 'easeOut' }}
        />
      ))}
    </motion.div>
  )
}