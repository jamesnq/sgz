export const CANONICAL_BRAND_NAME = 'SubGameZone'
export const BRAND_ALTERNATE_NAMES = ['Sub Game Zone', 'SGZ'] as const

export const FACEBOOK_URL = 'https://www.facebook.com/subgamezoneoffical'
export const MESSENGER_URL = 'https://m.me/subgamezoneoffical'
export const COMMUNITY_GROUP_URL = 'https://www.facebook.com/groups/brawlhallavnoffical'
export const DISCORD_URL = 'https://discord.gg/WVqbFsEm2V'

export const WORKING_HOURS_TEXT = '09:30 - 23:00 (hằng ngày)'
export const WORKING_HOURS_OPENS = '09:30'
export const WORKING_HOURS_CLOSES = '23:00'

export const DEFAULT_CONTACT_EMAIL = 'hotro@subgamezone.com'
export const BRAND_LOGO_PNG_PATH = '/web-app-manifest-512x512.png'

export function getContactEmail(): string {
  return process.env.NEXT_PUBLIC_EMAIL_CONTACT?.trim() || DEFAULT_CONTACT_EMAIL
}

export function getSameAsUrls(): string[] {
  return [FACEBOOK_URL, DISCORD_URL, COMMUNITY_GROUP_URL]
}

export function normalizeBaseUrl(url?: string | null): string {
  const fallback = 'https://subgamezone.com'
  const value = (url || fallback).trim().replace(/\/+$/, '')
  return value || fallback
}

export function toAbsoluteUrl(url: string | null | undefined, serverUrl: string): string {
  if (!url) return ''
  const trimmed = url.trim()
  if (!trimmed) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (trimmed.startsWith('//')) return `https:${trimmed}`
  const base = normalizeBaseUrl(serverUrl)
  return `${base}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`
}

export function stripBrandSuffix(title: string): string {
  return title
    .replace(/\s*\|\s*(?:Sub\s*Game\s*Zone|SubGameZone|SGZ)\s*$/i, '')
    .trim()
}

export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

export function isProductionHostUrl(url: string): boolean {
  try {
    const host = new URL(url).host
    return host === 'subgamezone.com' || host === 'www.subgamezone.com'
  } catch {
    return false
  }
}
