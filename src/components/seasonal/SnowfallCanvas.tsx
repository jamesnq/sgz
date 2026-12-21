'use client'

import React, { useEffect, useRef, useState } from 'react'
import {
  getSnowParticleCount,
  SNOW_PREF_KEY,
  SNOW_TOGGLE_EVENT,
  type SnowIntensity,
} from './types'

interface SnowflakeParticle {
  x: number
  y: number
  r: number
  vy: number
  vx: number
  alpha: number
  phase: number
}

function createFlake(width: number, height: number, randomY: boolean): SnowflakeParticle {
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -10,
    r: 1.1 + Math.random() * 2.1,
    vy: 0.35 + Math.random() * 0.75,
    vx: (Math.random() - 0.5) * 0.25,
    alpha: 0.35 + Math.random() * 0.5,
    phase: Math.random() * Math.PI * 2,
  }
}

export default function SnowfallCanvas({ intensity = 'medium' }: { intensity?: SnowIntensity }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [enabled, setEnabled] = useState(false)

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')

    const syncPreference = () => {
      if (mediaQuery.matches) {
        setEnabled(false)
        return
      }
      try {
        setEnabled(window.localStorage.getItem(SNOW_PREF_KEY) !== '0')
      } catch {
        setEnabled(true)
      }
    }

    syncPreference()

    const handleToggle = () => syncPreference()
    mediaQuery.addEventListener('change', syncPreference)
    window.addEventListener(SNOW_TOGGLE_EVENT, handleToggle)
    window.addEventListener('storage', handleToggle)

    return () => {
      mediaQuery.removeEventListener('change', syncPreference)
      window.removeEventListener(SNOW_TOGGLE_EVENT, handleToggle)
      window.removeEventListener('storage', handleToggle)
    }
  }, [])

  useEffect(() => {
    if (!enabled) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return

    let width = window.innerWidth
    let height = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)
    let particles: SnowflakeParticle[] = []
    let rafId: number | null = null
    let lastTime = performance.now()

    const setup = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const count = getSnowParticleCount(intensity, width < 768)
      particles = Array.from({ length: count }, () => createFlake(width, height, true))
    }

    const render = (now: number) => {
      if (document.visibilityState === 'hidden') {
        rafId = null
        return
      }

      const dt = Math.min((now - lastTime) / 16.67, 2.5)
      lastTime = now

      ctx.clearRect(0, 0, width, height)

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]!
        p.phase += 0.012 * dt
        p.y += p.vy * dt
        p.x += (p.vx + Math.sin(p.phase) * 0.28) * dt

        if (p.y > height + 8) {
          particles[i] = createFlake(width, height, false)
          continue
        }
        if (p.x > width + 8) p.x = -6
        else if (p.x < -8) p.x = width + 6

        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(226, 240, 255, ${p.alpha.toFixed(2)})`
        ctx.fill()
      }

      rafId = window.requestAnimationFrame(render)
    }

    const startLoop = () => {
      if (rafId !== null || document.visibilityState === 'hidden') return
      lastTime = performance.now()
      rafId = window.requestAnimationFrame(render)
    }

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
        rafId = null
      }
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') stopLoop()
      else startLoop()
    }

    setup()
    startLoop()

    window.addEventListener('resize', setup, { passive: true })
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      stopLoop()
      window.removeEventListener('resize', setup)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [enabled, intensity])

  if (!enabled) return null

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 opacity-45"
    />
  )
}
