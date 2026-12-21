import { getServerSideURL } from '@/utilities/getURL'
import {
  BRAND_ALTERNATE_NAMES,
  BRAND_LOGO_PNG_PATH,
  CANONICAL_BRAND_NAME,
  WORKING_HOURS_CLOSES,
  WORKING_HOURS_OPENS,
  getContactEmail,
  getSameAsUrls,
  normalizeBaseUrl,
} from '@/utilities/siteEntity'
import React from 'react'

export const WebSiteSchema = () => {
  const serverUrl = normalizeBaseUrl(getServerSideURL())
  const orgId = `${serverUrl}/#organization`
  const websiteId = `${serverUrl}/#website`
  const email = getContactEmail()

  const graphSchema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['Organization', 'OnlineStore'],
        '@id': orgId,
        name: CANONICAL_BRAND_NAME,
        alternateName: [...BRAND_ALTERNATE_NAMES],
        url: serverUrl,
        email,
        logo: {
          '@type': 'ImageObject',
          url: `${serverUrl}${BRAND_LOGO_PNG_PATH}`,
          width: 512,
          height: 512,
        },
        image: `${serverUrl}/og-default.png`,
        sameAs: getSameAsUrls(),
        areaServed: {
          '@type': 'Country',
          name: 'VN',
        },
        currenciesAccepted: 'VND',
        paymentAccepted: ['VietQR', 'PayOS', 'Chuyển khoản ngân hàng'],
        openingHoursSpecification: [
          {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: [
              'Monday',
              'Tuesday',
              'Wednesday',
              'Thursday',
              'Friday',
              'Saturday',
              'Sunday',
            ],
            opens: WORKING_HOURS_OPENS,
            closes: WORKING_HOURS_CLOSES,
          },
        ],
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'customer service',
          email,
          availableLanguage: 'Vietnamese',
          areaServed: 'VN',
        },
      },
      {
        '@type': 'WebSite',
        '@id': websiteId,
        name: CANONICAL_BRAND_NAME,
        alternateName: [...BRAND_ALTERNATE_NAMES],
        url: serverUrl,
        inLanguage: 'vi-VN',
        publisher: {
          '@id': orgId,
        },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${serverUrl}/products?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(graphSchema).replace(/</g, '\\u003c'),
      }}
    />
  )
}
