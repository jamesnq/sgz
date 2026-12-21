const redirects = async () => {
  const internetExplorerRedirect = {
    destination: '/ie-incompatible.html',
    has: [
      {
        type: 'header',
        key: 'user-agent',
        value: '(.*Trident.*)', // all ie browsers
      },
    ],
    permanent: false,
    source: '/:path((?!ie-incompatible.html$).*)', // all pages except the incompatibility page
  }

  const sitemapRedirect = {
    source: '/sitemap.xml',
    destination: '/server-sitemap.xml',
    permanent: true,
  }

  const redirects = [internetExplorerRedirect, sitemapRedirect]

  return redirects
}

export default redirects
