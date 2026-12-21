import { describe, expect, test } from 'vitest'
import {
  DEFAULT_SITE_SETTINGS,
  getSnowParticleCount,
  resolveSiteSettings,
} from '@/components/seasonal/types'

describe('SiteSettings seasonal theme resolver', () => {
  test('falls back safely to disabled defaults for null or invalid input', () => {
    expect(resolveSiteSettings(null)).toEqual(DEFAULT_SITE_SETTINGS)
    expect(resolveSiteSettings('bad')).toEqual(DEFAULT_SITE_SETTINGS)
    expect(resolveSiteSettings({ seasonalTheme: 'unknown' }).seasonalTheme).toBe('none')
  })

  test('resolves christmas mode options and sanitizes unsafe banner links', () => {
    const resolved = resolveSiteSettings({
      seasonalTheme: 'christmas',
      christmasOptions: {
        enableSnow: true,
        snowIntensity: 'high',
        logoSantaHat: false,
      },
      promoBanner: {
        enabled: true,
        badge: 'NOEL 2026',
        message: 'Giam 15% key Steam',
        voucherCode: 'NOEL15',
        ctaLabel: 'Xem ngay',
        ctaHref: 'javascript:alert(1)',
      },
    })

    expect(resolved.seasonalTheme).toBe('christmas')
    expect(resolved.christmasOptions).toEqual({
      enableSnow: true,
      snowIntensity: 'high',
      logoSantaHat: false,
    })
    expect(resolved.promoBanner.enabled).toBe(true)
    expect(resolved.promoBanner.badge).toBe('NOEL 2026')
    expect(resolved.promoBanner.voucherCode).toBe('NOEL15')
    expect(resolved.promoBanner.ctaHref).toBe('')
  })

  test('caps snow particle count strictly at 32 desktop and 14 mobile', () => {
    for (const intensity of ['low', 'medium', 'high'] as const) {
      expect(getSnowParticleCount(intensity, false)).toBeLessThanOrEqual(32)
      expect(getSnowParticleCount(intensity, true)).toBeLessThanOrEqual(14)
    }
    expect(getSnowParticleCount('low', false)).toBeLessThan(getSnowParticleCount('high', false))
    expect(getSnowParticleCount('low', true)).toBeLessThan(getSnowParticleCount('high', true))
  })
})
