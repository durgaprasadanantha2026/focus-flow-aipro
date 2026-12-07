import { useEffect, useRef } from 'react'

interface Ripple { x: number; y: number; born: number; maxR: number }

export function WaterEffect() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const ripplesRef = useRef<Ripple[]>([])
  const lastSpawnRef = useRef(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)

    const onMove = (e: MouseEvent) => {
      const now = performance.now()
      if (now - lastSpawnRef.current < 60) return
      lastSpawnRef.current = now
      ripplesRef.current.push({ x: e.clientX, y: e.clientY, born: now, maxR: 120 })
    }
    window.addEventListener('mousemove', onMove)

    let raf = 0
    const draw = (now: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const ripples = ripplesRef.current
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i]
        const age = (now - rp.born) / 1000
        const progress = age / 1.6
        if (progress >= 1) { ripples.splice(i, 1); continue }
        const r = progress * rp.maxR
        const alpha = (1 - progress) * 0.5
        // draw concentric wave rings with sine distortion
        for (let k = 0; k < 3; k++) {
          const rr = r - k * 12
          if (rr <= 0) continue
          ctx.beginPath()
          const segments = 64
          for (let s = 0; s <= segments; s++) {
            const a = (s / segments) * Math.PI * 2
            const wobble = Math.sin(a * 6 + age * 8) * (3 * (1 - progress))
            const x = rp.x + Math.cos(a) * (rr + wobble)
            const y = rp.y + Math.sin(a) * (rr + wobble)
            if (s === 0) ctx.moveTo(x, y)
            else ctx.lineTo(x, y)
          }
          ctx.closePath()
          ctx.strokeStyle = `rgba(52,211,153,${alpha * (1 - k * 0.25)})`
          ctx.lineWidth = 1.4
          ctx.stroke()
        }
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('mousemove', onMove)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-30"
      aria-hidden
    />
  )
}