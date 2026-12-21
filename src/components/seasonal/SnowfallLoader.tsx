'use client'

import dynamic from 'next/dynamic'
import type { SnowIntensity } from './types'

const SnowfallCanvas = dynamic(() => import('./SnowfallCanvas'), {
  ssr: false,
})

export function SnowfallLoader({ intensity }: { intensity: SnowIntensity }) {
  return <SnowfallCanvas intensity={intensity} />
}
