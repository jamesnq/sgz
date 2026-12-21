import type { Metadata } from 'next'
import Link from 'next/link'
import { BreadcrumbStructuredData } from '@/components/SEO/BreadcrumbStructuredData'
import { getServerSideURL } from '@/utilities/getURL'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import {
  CANONICAL_BRAND_NAME,
  COMMUNITY_GROUP_URL,
  DISCORD_URL,
  FACEBOOK_URL,
  MESSENGER_URL,
  WORKING_HOURS_TEXT,
  getContactEmail,
  normalizeBaseUrl,
} from '@/utilities/siteEntity'

const serverUrl = normalizeBaseUrl(getServerSideURL())

export const metadata: Metadata = {
  title: 'Liên hệ & Hỗ trợ',
  description: `Kênh liên hệ chính thức của ${CANONICAL_BRAND_NAME}: Facebook Messenger, Discord, Email, khung giờ trực ${WORKING_HOURS_TEXT} và hướng dẫn gửi mã đơn hàng.`,
  alternates: {
    canonical: `${serverUrl}/info/contact`,
  },
  ...mergeOpenGraph({
    title: `Liên hệ & Hỗ trợ | ${CANONICAL_BRAND_NAME}`,
    description: `Liên hệ đội ngũ ${CANONICAL_BRAND_NAME} qua Messenger, Discord hoặc Email để được hỗ trợ đơn hàng và bảo hành.`,
    url: `${serverUrl}/info/contact`,
  }),
}

export default function ContactPage() {
  const email = getContactEmail()

  const channels = [
    {
      name: 'Facebook Messenger',
      handle: 'm.me/subgamezoneoffical',
      href: MESSENGER_URL,
      purpose: 'Tư vấn chọn game, kiểm tra đơn hàng, bảo hành nhanh',
    },
    {
      name: 'Facebook Fanpage',
      handle: 'facebook.com/subgamezoneoffical',
      href: FACEBOOK_URL,
      purpose: 'Thông báo khuyến mãi, cập nhật dịch vụ mới',
    },
    {
      name: 'Discord Server',
      handle: 'discord.gg/WVqbFsEm2V',
      href: DISCORD_URL,
      purpose: 'Hỗ trợ kỹ thuật, cài đặt Steam Offline, giao lưu cộng đồng',
    },
    {
      name: 'Cộng đồng Brawlhalla VN',
      handle: 'facebook.com/groups/brawlhallavnoffical',
      href: COMMUNITY_GROUP_URL,
      purpose: 'Trao đổi về Brawlhalla, giải đấu và sự kiện cộng đồng',
    },
    {
      name: 'Email',
      handle: email,
      href: `mailto:${email}`,
      purpose: 'Khiếu nại, hợp tác đối tác và yêu cầu dữ liệu cá nhân',
    },
  ]

  return (
    <>
      <BreadcrumbStructuredData
        items={[
          { name: 'Trang chủ', item: '/' },
          { name: 'Liên hệ', item: '/info/contact' },
        ]}
      />

      <article className="space-y-8">
        <header>
          <h1 className="mb-4">Liên hệ và hỗ trợ {CANONICAL_BRAND_NAME}</h1>
          <p className="text-base text-foreground/90 leading-relaxed">
            Đội ngũ hỗ trợ {CANONICAL_BRAND_NAME} làm việc hằng ngày trong khung giờ{' '}
            <strong>{WORKING_HOURS_TEXT}</strong>. Để được kiểm tra nhanh nhất, vui lòng gửi kèm mã
            đơn hàng (#ID) và email tài khoản đã đặt hàng khi nhắn tin.
          </p>
        </header>

        <section>
          <h2>Danh sách kênh liên hệ chính thức</h2>
          <div className="not-prose overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-sm">
              <thead className="bg-secondary/50 text-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">Kênh</th>
                  <th className="px-4 py-3 font-semibold">Địa chỉ</th>
                  <th className="px-4 py-3 font-semibold">Phù hợp cho</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-muted-foreground">
                {channels.map((channel) => (
                  <tr key={channel.name}>
                    <td className="px-4 py-3 font-medium text-foreground">{channel.name}</td>
                    <td className="px-4 py-3">
                      <a
                        href={channel.href}
                        target={channel.href.startsWith('http') ? '_blank' : undefined}
                        rel={channel.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                        className="text-primary hover:underline break-all"
                      >
                        {channel.handle}
                      </a>
                    </td>
                    <td className="px-4 py-3">{channel.purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2>Thời gian phản hồi dự kiến</h2>
          <ul>
            <li>
              <strong>Trong khung giờ {WORKING_HOURS_TEXT}:</strong> Phản hồi qua Messenger và
              Discord trong vòng 5 đến 30 phút tùy lưu lượng đơn.
            </li>
            <li>
              <strong>Ngoài khung giờ trực:</strong> Sản phẩm có sẵn (AVAILABLE) vẫn được giao tự
              động 24/7; tin nhắn hỗ trợ sẽ được xử lý ngay khi mở ca sáng hôm sau (09:30).
            </li>
            <li>
              <strong>Qua email:</strong> Phản hồi trong vòng 24 giờ làm việc.
            </li>
          </ul>
          <p className="text-sm text-muted-foreground">
            Bạn có thể kiểm tra trước <Link href="/info/faq">Câu hỏi thường gặp</Link> hoặc{' '}
            <Link href="/info/warranty">Chính sách bảo hành & hoàn tiền</Link>.
          </p>
        </section>
      </article>
    </>
  )
}
