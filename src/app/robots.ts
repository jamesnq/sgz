import type { MetadataRoute } from 'next'

const PRIVATE_DISALLOW_PATHS = [
  '/admin',
  '/admin/*',
  '/auth',
  '/auth/*',
  '/api',
  '/api/*',
  '/cart',
  '/checkout',
  '/account/orders',
  '/account/settings',
  '/user/*',
  '/workspace',
  '/next/*',
  '/products?*refinementList*',
  '/products?*sortBy*',
  '/products?*range*',
  '/products?*page=*',
]

const AI_CRAWLERS = [
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'Perplexity-User',
  'Claude-SearchBot',
  'Claude-User',
  'GPTBot',
  'ClaudeBot',
  'Google-Extended',
  'Applebot-Extended',
  'Bingbot',
  'Googlebot',
]

export default function robots(): MetadataRoute.Robots {
  const siteUrl = (process.env.NEXT_PUBLIC_SERVER_URL || 'https://subgamezone.com').replace(
    /\/$/,
    '',
  )
  const siteHost = new URL(siteUrl).host
  const isProductionHost = siteHost === 'subgamezone.com' || siteHost === 'www.subgamezone.com'

  if (!isProductionHost) {
    return {
      rules: [
        {
          userAgent: '*',
          disallow: '/',
        },
      ],
      host: siteHost,
    }
  }

  return {
    rules: [
      {
        userAgent: ['facebookexternalhit', 'Facebot', 'Twitterbot', 'LinkedInBot', 'Discordbot'],
        allow: '/',
      },
      {
        userAgent: AI_CRAWLERS,
        allow: ['/', '/llms.txt', '/llms-full.txt'],
        disallow: PRIVATE_DISALLOW_PATHS,
      },
      {
        userAgent: 'Googlebot-Image',
        allow: '/',
      },
      {
        userAgent: '*',
        allow: '/',
        disallow: PRIVATE_DISALLOW_PATHS,
      },
    ],
    sitemap: [`${siteUrl}/server-sitemap.xml`],
    host: siteHost,
  }
}
