import type { Metadata } from 'next'
import React from 'react'
import { Be_Vietnam_Pro } from 'next/font/google'
import { GeistMono } from 'geist/font/mono'

import { Header } from '@/collections/Globals/Header/Component'
import { AdminBar } from '@/components/AdminBar'
import Footer from '@/components/footer'
import { RecentPurchaseToast } from '@/components/RecentPurchaseToast'
import { WebSiteSchema } from '@/components/SEO/WebSiteSchema'
import { SeasonalPromoBanner } from '@/components/seasonal/SeasonalPromoBanner'
import { SnowfallLoader } from '@/components/seasonal/SnowfallLoader'
import { DEFAULT_SITE_SETTINGS, resolveSiteSettings } from '@/components/seasonal/types'
import { config } from '@/config'
import { Providers } from '@/providers'
import { SITE_DESCRIPTION } from '@/utilities/constants'
import { getCachedGlobal } from '@/utilities/getGlobals'
import { getServerSideURL } from '@/utilities/getURL'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import { CANONICAL_BRAND_NAME, isProductionHostUrl, normalizeBaseUrl } from '@/utilities/siteEntity'
import './globals.css'

const beVietnamPro = Be_Vietnam_Pro({
  weight: ['400', '500', '600', '700', '800'],
  subsets: ['latin', 'vietnamese'],
  variable: '--font-be-vietnam-pro',
  display: 'swap',
  adjustFontFallback: true,
})

function getOfflinePreviewSiteSettings() {
  if (process.env.PREVIEW_SEASONAL_THEME === 'christmas') {
    return resolveSiteSettings({
      seasonalTheme: 'christmas',
      christmasOptions: {
        enableSnow: true,
        snowIntensity: 'medium',
        logoSantaHat: true,
      },
      promoBanner: {
        enabled: true,
        badge: 'XMAS SALE',
        message: 'Giảm thêm 15% đơn hàng key Steam mùa Giáng Sinh',
        voucherCode: 'NOEL15',
        ctaLabel: 'Xem sản phẩm',
        ctaHref: '/products',
      },
    })
  }
  return DEFAULT_SITE_SETTINGS
}

async function loadSiteSettings() {
  if (process.env.NODE_ENV !== 'production' && process.env.PREVIEW_OFFLINE_UI === '1') {
    return getOfflinePreviewSiteSettings()
  }

  try {
    const raw = await getCachedGlobal('site-settings', 0)()
    return resolveSiteSettings(raw)
  } catch {
    return DEFAULT_SITE_SETTINGS
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const siteSettings = await loadSiteSettings()
  const isChristmas = siteSettings.seasonalTheme === 'christmas'
  const enableSnow = isChristmas && siteSettings.christmasOptions.enableSnow
  const santaHat = isChristmas && siteSettings.christmasOptions.logoSantaHat
  const showPromoBanner =
    siteSettings.promoBanner.enabled &&
    Boolean(siteSettings.promoBanner.message || siteSettings.promoBanner.voucherCode)

  return (
    <html
      lang="vi"
      data-theme="dark"
      data-seasonal={siteSettings.seasonalTheme}
      suppressHydrationWarning
      className={`${beVietnamPro.variable} ${GeistMono.variable} scroll-smooth`}
    >
      <body className={`${beVietnamPro.className} antialiased`}>
        <WebSiteSchema />
        <Providers>
          <AdminBar />
          {showPromoBanner && (
            <SeasonalPromoBanner
              banner={siteSettings.promoBanner}
              seasonalTheme={siteSettings.seasonalTheme}
            />
          )}
          <Header
            seasonalTheme={siteSettings.seasonalTheme}
            enableSnow={enableSnow}
            santaHat={santaHat}
          />
          {children}
          <Footer seasonalTheme={siteSettings.seasonalTheme} santaHat={santaHat} />
          <RecentPurchaseToast />
          {enableSnow && (
            <SnowfallLoader intensity={siteSettings.christmasOptions.snowIntensity} />
          )}
        </Providers>
      </body>
    </html>
  )
}

const serverUrl = normalizeBaseUrl(getServerSideURL())
const isProductionHost = isProductionHostUrl(serverUrl)

export const metadata: Metadata = {
  metadataBase: new URL(serverUrl),
  ...(isProductionHost ? {} : { robots: { index: false, follow: false } }),
  title: {
    template: `%s | ${CANONICAL_BRAND_NAME}`,
    default: `${CANONICAL_BRAND_NAME} - Key Steam, tài khoản Steam Offline, nạp game`,
  },
  description: SITE_DESCRIPTION,
  icons: {
    icon: [
      { url: '/favicon-32x32.png' },
      { url: '/favicon-96x96.png', sizes: '96x96', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: '/apple-touch-icon.png',
  },
  manifest: '/site.webmanifest',
  appleWebApp: {
    title: config.NEXT_PUBLIC_SITE_NAME,
  },
  ...mergeOpenGraph(),
}
