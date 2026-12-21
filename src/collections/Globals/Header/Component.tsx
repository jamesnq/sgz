import { HeaderClient } from './Component.client'
import React from 'react'
import type { SeasonalTheme } from '@/components/seasonal/types'

export async function Header({
  seasonalTheme = 'none',
  enableSnow = false,
  santaHat = false,
}: {
  seasonalTheme?: SeasonalTheme
  enableSnow?: boolean
  santaHat?: boolean
}) {
  return (
    <HeaderClient
      seasonalTheme={seasonalTheme}
      enableSnow={enableSnow}
      santaHat={santaHat}
    />
  )
}
