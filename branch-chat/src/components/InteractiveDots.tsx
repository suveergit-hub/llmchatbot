import { useEffect, useRef, type RefObject } from 'react'

interface InteractiveDotsProps {
  containerRef: RefObject<HTMLDivElement | null>
  darkMode: boolean
}

export function InteractiveDots({ containerRef, darkMode }: InteractiveDotsProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const spacing = 26
    const lensRadius = 175
    const maxPush = 11 // Outward lens push (creates the 3D zoom illusion)

    let width = 0
    let height = 0
    let dpr = 1
    let frameId = 0

    // Target cursor position vs smoothed position for fluid motion
    const target = { x: -999, y: -999, active: false }
    const current = { x: -999, y: -999, strength: 0 }

    function resize() {
      if (!container || !canvas || !ctx) return
      const rect = container.getBoundingClientRect()
      width = rect.width
      height = rect.height
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      draw()
    }

    function draw() {
      if (!ctx) return
      ctx.clearRect(0, 0, width, height)

      // Subtle indigo/purple radial lift right under the 3D lens
      if (current.strength > 0.01) {
        const glow = ctx.createRadialGradient(
          current.x,
          current.y,
          0,
          current.x,
          current.y,
          lensRadius,
        )
        const glowColor = darkMode
          ? `rgba(129, 114, 255, ${0.1 * current.strength})`
          : `rgba(79, 70, 229, ${0.06 * current.strength})`
        glow.addColorStop(0, glowColor)
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
        ctx.fillStyle = glow
        ctx.fillRect(0, 0, width, height)
      }

      const startX = (width % spacing) / 2
      const startY = (height % spacing) / 2

      for (let gx = startX; gx <= width; gx += spacing) {
        for (let gy = startY; gy <= height; gy += spacing) {
          const dx = gx - current.x
          const dy = gy - current.y
          const dist = Math.hypot(dx, dy)

          let x = gx
          let y = gy
          let radius = 1
          let t = 0

          if (current.strength > 0.01 && dist < lensRadius) {
            // Smooth curve: 1 right at cursor, 0 at edge of lens
            const norm = 1 - dist / lensRadius
            t = norm * norm * current.strength

            // Push dots gently outward from cursor to create 3D magnification
            if (dist > 0.5) {
              const push = Math.sin(norm * Math.PI) * maxPush * current.strength
              x += (dx / dist) * push
              y += (dy / dist) * push
            }

            // Grow dot size closer to the viewer
            radius = 1 + t * 1.75
          }

          if (t > 0.01) {
            // Blend toward vibrant indigo/purple near the cursor
            ctx.fillStyle = darkMode
              ? `rgba(${Math.round(138 + 28 * t)}, ${Math.round(125 + 35 * t)}, 255, ${0.14 + t * 0.58})`
              : `rgba(${Math.round(67 + 25 * t)}, ${Math.round(56 + 14 * t)}, ${Math.round(202 + 28 * t)}, ${0.1 + t * 0.45})`
          } else {
            ctx.fillStyle = darkMode ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0, 0, 0, 0.07)'
          }

          ctx.beginPath()
          ctx.arc(x, y, radius, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }

    function animate() {
      const targetStrength = target.active ? 1 : 0
      current.x += (target.x - current.x) * 0.18
      current.y += (target.y - current.y) * 0.18
      current.strength += (targetStrength - current.strength) * 0.12

      draw()

      const settled =
        Math.abs(target.x - current.x) < 0.25 &&
        Math.abs(target.y - current.y) < 0.25 &&
        Math.abs(targetStrength - current.strength) < 0.005

      if (!settled) {
        frameId = requestAnimationFrame(animate)
      } else {
        frameId = 0
      }
    }

    function startLoop() {
      if (!frameId) frameId = requestAnimationFrame(animate)
    }

    function onPointerMove(e: PointerEvent) {
      if (!container) return
      const rect = container.getBoundingClientRect()
      const nextX = e.clientX - rect.left
      const nextY = e.clientY - rect.top
      if (!target.active) {
        current.x = nextX
        current.y = nextY
      }
      target.x = nextX
      target.y = nextY
      target.active = true
      startLoop()
    }

    function onPointerLeave() {
      target.active = false
      startLoop()
    }

    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(container)
    container.addEventListener('pointermove', onPointerMove)
    container.addEventListener('pointerleave', onPointerLeave)

    return () => {
      if (frameId) cancelAnimationFrame(frameId)
      observer.disconnect()
      container.removeEventListener('pointermove', onPointerMove)
      container.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [containerRef, darkMode])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  )
}
