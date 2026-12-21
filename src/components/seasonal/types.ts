export type SeasonalTheme = 'none' | 'christmas'
export type SnowIntensity = 'low' | 'medium' | 'high'

export interface ResolvedSiteSettings {
  seasonalTheme: SeasonalTheme
  christmasOptions: {
    enableSnow: boolean
    snowIntensity: SnowIntensity
    logoSantaHat: boolean
  }
  promoBanner: {
    enabled: boolean
    badge: string
    message: string
    voucherCode: string
    ctaLabel: string
    ctaHref: string
  }
}

export const DEFAULT_SITE_SETTINGS: ResolvedSiteSettings = {
  seasonalTheme: 'none',
  christmasOptions: {
    enableSnow: true,
    snowIntensity: 'medium',
    logoSantaHat: true,
  },
  promoBanner: {
    enabled: false,
    badge: 'XMAS SALE',
    message: '',
    voucherCode: '',
    ctaLabel: '',
    ctaHref: '',
  },
}

export const SNOW_PREF_KEY = 'sgz:snow-enabled'
export const SNOW_TOGGLE_EVENT = 'sgz:snow-toggle'

export function resolveSiteSettings(raw: unknown): ResolvedSiteSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_SITE_SETTINGS

  const record = raw as Record<string, any>
  const seasonalTheme: SeasonalTheme =
    record.seasonalTheme === 'christmas' ? 'christmas' : 'none'

  const rawChristmas = record.christmasOptions as Record<string, any> | undefined
  const rawIntensity = rawChristmas?.snowIntensity
  const snowIntensity: SnowIntensity =
    rawIntensity === 'low' || rawIntensity === 'high' ? rawIntensity : 'medium'

  const rawBanner = record.promoBanner as Record<string, any> | undefined
  const ctaHrefRaw = typeof rawBanner?.ctaHref === 'string' ? rawBanner.ctaHref.trim() : ''
  // Reject javascript: or unsafe schemes on CMS-entered links
  const ctaHref =
    ctaHrefRaw.startsWith('/') || ctaHrefRaw.startsWith('https://') || ctaHrefRaw.startsWith('http://')
      ? ctaHrefRaw
      : ''

  return {
    seasonalTheme,
    christmasOptions: {
      enableSnow: rawChristmas?.enableSnow !== false,
      snowIntensity,
      logoSantaHat: rawChristmas?.logoSantaHat !== false,
    },
    promoBanner: {
      enabled: Boolean(rawBanner?.enabled),
      badge: typeof rawBanner?.badge === 'string' && rawBanner.badge.trim()
        ? rawBanner.badge.trim()
        : 'XMAS SALE',
      message: typeof rawBanner?.message === 'string' ? rawBanner.message.trim() : '',
      voucherCode: typeof rawBanner?.voucherCode === 'string' ? rawBanner.voucherCode.trim() : '',
      ctaLabel: typeof rawBanner?.ctaLabel === 'string' ? rawBanner.ctaLabel.trim() : '',
      ctaHref,
    },
  }
}

export function getSnowParticleCount(intensity: SnowIntensity, isMobile: boolean): number {
  if (isMobile) {
    if (intensity === 'low') return 8
    if (intensity === 'high') return 14
    return 11
  }
  if (intensity === 'low') return 16
  if (intensity === 'high') return 32
  return 24
}
