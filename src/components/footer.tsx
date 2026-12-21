import { config } from '@/config'
import { cn } from '@/utilities/ui'
import { SITE_DESCRIPTION } from '@/utilities/constants'
import { infoLinks } from '@/utilities/infoLinks'
import type { LucideIcon } from 'lucide-react'
import * as React from 'react'
import Link from 'next/link'
import { Logo } from '@/components/Logo/Logo'
import { SnowRidgeDivider } from '@/components/seasonal/SnowRidgeDivider'
import type { SeasonalTheme } from '@/components/seasonal/types'

const DiscordIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    role="img"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <title>Discord</title>
    <path
      fill="currentColor"
      d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z"
    />
  </svg>
)

const FacebookIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    role="img"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <title>Facebook</title>
    <path
      fill="currentColor"
      d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z"
    />
  </svg>
)

interface FooterLink {
  name: string
  Icon: LucideIcon | React.FC<React.SVGProps<SVGSVGElement>>
  target?: '_blank'
  href?: string
}

interface FooterColumn {
  title: string
  links: FooterLink[]
}

interface FooterProps extends React.HTMLAttributes<HTMLElement> {
  brand: {
    name: string
    description: string
  }
  columns: FooterColumn[]
  copyright?: string
  seasonalTheme?: SeasonalTheme
  santaHat?: boolean
}

function FooterComponent({
  className,
  brand,
  columns,
  copyright,
  seasonalTheme = 'none',
  santaHat = false,
  ...props
}: FooterProps) {
  const isChristmas = seasonalTheme === 'christmas'

  return (
    <div className="mt-24 w-full">
      {isChristmas && <SnowRidgeDivider />}
      <footer
        id="footer"
        className={cn(
          'w-full bg-card pt-14 pb-20 sm:pb-8',
          !isChristmas && 'border-t border-border',
          className,
        )}
        {...props}
      >
        <div className="w-full px-6 lg:px-12 max-w-[1440px] mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-0">
            <div className="lg:col-span-4 flex flex-col items-start">
              <Link className="flex items-center mb-6" href="/">
                <Logo className="h-16 md:h-20 w-auto" santaHat={santaHat} />
              </Link>
              <p className="text-muted-foreground max-w-sm leading-relaxed text-sm">
                {brand.description}
              </p>
            </div>

            <div className="grid grid-cols-2 lg:col-span-8 lg:justify-items-end gap-12 lg:gap-8">
              {columns.map(({ title, links }) => (
                <div key={title} className="flex flex-col items-start lg:items-end">
                  <h3 className="text-foreground font-semibold tracking-wide uppercase text-xs mb-5">
                    {title}
                  </h3>
                  <ul className="space-y-3.5">
                    {links.map(({ name, Icon, href, target }) => {
                      const linkHref = href || '#'
                      const isExternal = target === '_blank' || linkHref.startsWith('http')
                      const linkClass =
                        'flex items-center gap-2.5 text-sm text-muted-foreground hover:text-primary-text transition-colors group font-medium'
                      return (
                        <li key={name} className="flex lg:justify-end">
                          {isExternal ? (
                            <a
                              href={linkHref}
                              target={target}
                              rel={target === '_blank' ? 'noopener noreferrer' : undefined}
                              className={linkClass}
                            >
                              <Icon className="w-4 h-4 shrink-0 text-muted-foreground group-hover:text-primary-text transition-colors" />
                              <span>{name}</span>
                            </a>
                          ) : (
                            <Link href={linkHref} className={linkClass}>
                              <Icon className="w-4 h-4 shrink-0 text-muted-foreground group-hover:text-primary-text transition-colors" />
                              <span>{name}</span>
                            </Link>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {copyright && (
            <div className="mt-16 border-t border-border/70 pt-6 flex justify-center">
              <p className="text-xs text-muted-foreground">{copyright}</p>
            </div>
          )}
        </div>
      </footer>
    </div>
  )
}

export { infoLinks }

export default function Footer({
  seasonalTheme = 'none',
  santaHat = false,
}: {
  seasonalTheme?: SeasonalTheme
  santaHat?: boolean
}) {
  return (
    <FooterComponent
      className="min-h-[300px]"
      seasonalTheme={seasonalTheme}
      santaHat={santaHat}
      brand={{
        name: config.NEXT_PUBLIC_SITE_NAME,
        description: SITE_DESCRIPTION,
      }}
      columns={[
        {
          title: 'Cộng đồng',
          links: [
            {
              name: 'Discord',
              Icon: DiscordIcon,
              href: 'https://discord.gg/WVqbFsEm2V',
              target: '_blank',
            },
            {
              name: 'Fanpage',
              Icon: FacebookIcon,
              href: 'https://www.facebook.com/subgamezoneoffical',
              target: '_blank',
            },
            {
              name: 'Nhóm Cộng Đồng',
              Icon: FacebookIcon,
              href: 'https://www.facebook.com/groups/brawlhallavnoffical',
              target: '_blank',
            },
          ],
        },
        {
          title: 'Thông tin',
          links: infoLinks,
        },
      ]}
      copyright={`© ${new Date().getFullYear()} ${config.NEXT_PUBLIC_SITE_NAME}.`}
    />
  )
}
