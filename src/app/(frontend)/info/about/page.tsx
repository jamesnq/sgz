import type { Metadata } from 'next'
import Link from 'next/link'
import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import { BreadcrumbStructuredData } from '@/components/SEO/BreadcrumbStructuredData'
import { getServerSideURL } from '@/utilities/getURL'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import { getProductWhereClause } from '@/utilities/productFilters'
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

export const dynamic = 'force-dynamic'

const serverUrl = normalizeBaseUrl(getServerSideURL())

export const metadata: Metadata = {
  title: 'Giới thiệu',
  description: `${CANONICAL_BRAND_NAME} phân phối Key Steam bản quyền, tài khoản Steam Offline, gói nạp game và tài khoản số tại Việt Nam. Thanh toán VietQR 0% phí, giao tự động 24/7.`,
  alternates: {
    canonical: `${serverUrl}/info/about`,
  },
  ...mergeOpenGraph({
    title: `Giới thiệu | ${CANONICAL_BRAND_NAME}`,
    description: `Tìm hiểu về mô hình giao hàng, phương thức thanh toán VietQR và chính sách hỗ trợ của ${CANONICAL_BRAND_NAME}.`,
    url: `${serverUrl}/info/about`,
  }),
}

const getStoreStats = unstable_cache(
  async () => {
    try {
      const payload = await getPayload({ config: configPromise })
      const [ordersCount, usersCount, productsCount] = await Promise.all([
        payload.count({ collection: 'orders', overrideAccess: true }),
        payload.count({ collection: 'users', overrideAccess: true }),
        payload.count({
          collection: 'products',
          where: getProductWhereClause(),
          overrideAccess: true,
        }),
      ])
      return {
        orders: ordersCount.totalDocs,
        users: usersCount.totalDocs,
        products: productsCount.totalDocs,
      }
    } catch {
      return null
    }
  },
  ['about-store-stats'],
  { revalidate: 3600, tags: ['stats'] },
)

export default async function AboutPage() {
  const stats = await getStoreStats()
  const email = getContactEmail()

  return (
    <>
      <BreadcrumbStructuredData
        items={[
          { name: 'Trang chủ', item: '/' },
          { name: 'Giới thiệu', item: '/info/about' },
        ]}
      />
      <article className="space-y-8">
        <header>
          <h1 className="mb-4">Giới thiệu {CANONICAL_BRAND_NAME}</h1>
          <p className="text-base md:text-lg text-foreground/90 leading-relaxed">
            {CANONICAL_BRAND_NAME} là cửa hàng trực tuyến tại Việt Nam chuyên phân phối Key Steam
            bản quyền, tài khoản Steam Offline, dịch vụ nạp game (như Brawlhalla Mammoth Coins,
            Battle Pass) và tài khoản số. Khách hàng thanh toán trực tiếp qua VietQR (PayOS) với
            0% phí giao dịch mà không cần thẻ quốc tế, nhận hàng tự động 24/7 đối với sản phẩm có
            sẵn.
          </p>
        </header>

        {stats && (
          <section>
            <h2>Số liệu vận hành thực tế</h2>
            <div className="not-prose overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-sm">
                <thead className="bg-secondary/50 text-foreground">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Chỉ số</th>
                    <th className="px-4 py-3 font-semibold tabular-nums">Giá trị hiện tại</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-muted-foreground">
                  <tr>
                    <td className="px-4 py-3">Đơn hàng đã ghi nhận trên hệ thống</td>
                    <td className="px-4 py-3 font-semibold text-foreground tabular-nums">
                      {stats.orders.toLocaleString('vi-VN')}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3">Tài khoản khách hàng đã đăng ký</td>
                    <td className="px-4 py-3 font-semibold text-foreground tabular-nums">
                      {stats.users.toLocaleString('vi-VN')}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3">Sản phẩm đang mở bán công khai</td>
                    <td className="px-4 py-3 font-semibold text-foreground tabular-nums">
                      {stats.products.toLocaleString('vi-VN')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Số liệu được đếm trực tiếp từ cơ sở dữ liệu đơn hàng của {CANONICAL_BRAND_NAME}.
            </p>
          </section>
        )}

        <section>
          <h2>Các nhóm sản phẩm và quy trình giao hàng</h2>
          <div className="not-prose overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-sm">
              <thead className="bg-secondary/50 text-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">Nhóm dịch vụ</th>
                  <th className="px-4 py-3 font-semibold">Cách giao hàng</th>
                  <th className="px-4 py-3 font-semibold">Thời gian xử lý</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-muted-foreground">
                <tr>
                  <td className="px-4 py-3 font-medium text-foreground">Key Steam bản quyền</td>
                  <td className="px-4 py-3">Hiển thị trong trang chi tiết đơn hàng và gửi qua email</td>
                  <td className="px-4 py-3">Tự động 24/7 khi trạng thái là Có sẵn</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-foreground">Tài khoản Steam Offline</td>
                  <td className="px-4 py-3">Giao thông tin đăng nhập kèm hướng dẫn kích hoạt Offline</td>
                  <td className="px-4 py-3">Tự động 24/7 khi trạng thái là Có sẵn</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-foreground">Nạp game (Brawlhalla, gói vật phẩm)</td>
                  <td className="px-4 py-3">Nhân viên xử lý theo thông tin đơn hàng khách cung cấp</td>
                  <td className="px-4 py-3">{WORKING_HOURS_TEXT}</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-foreground">Tài khoản số & Gói đăng ký</td>
                  <td className="px-4 py-3">Giao tự động hoặc xử lý thủ công theo từng phiên bản</td>
                  <td className="px-4 py-3">Ghi rõ ngay trên trang sản phẩm</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2>Thanh toán và đăng nhập thuận tiện tại Việt Nam</h2>
          <p>
            Mọi giao dịch trên {CANONICAL_BRAND_NAME} dùng đồng Việt Nam (VND) và quét mã VietQR qua
            cổng PayOS, không thu phụ phí cổng thanh toán. Hệ thống hỗ trợ đăng nhập bằng tài khoản
            Google hoặc mã OTP 6 số gửi về email, giúp khách mở liên kết từ Facebook, Messenger, Zalo
            hay TikTok vẫn đăng nhập và mua hàng bình thường.
          </p>
        </section>

        <section>
          <h2>Kênh chính thức</h2>
          <ul>
            <li>
              <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer">
                Facebook Fanpage {CANONICAL_BRAND_NAME}
              </a>
            </li>
            <li>
              <a href={MESSENGER_URL} target="_blank" rel="noopener noreferrer">
                Facebook Messenger hỗ trợ trực tiếp
              </a>
            </li>
            <li>
              <a href={DISCORD_URL} target="_blank" rel="noopener noreferrer">
                Discord Server {CANONICAL_BRAND_NAME}
              </a>
            </li>
            <li>
              <a href={COMMUNITY_GROUP_URL} target="_blank" rel="noopener noreferrer">
                Cộng đồng Brawlhalla Việt Nam
              </a>
            </li>
            <li>
              Email hỗ trợ: <a href={`mailto:${email}`}>{email}</a>
            </li>
          </ul>
          <p>
            Xem thêm <Link href="/info/warranty">Chính sách bảo hành & hoàn tiền</Link>,{' '}
            <Link href="/info/faq">Câu hỏi thường gặp</Link>, hoặc{' '}
            <Link href="/info/contact">Liên hệ & hỗ trợ</Link>.
          </p>
        </section>
      </article>
    </>
  )
}
