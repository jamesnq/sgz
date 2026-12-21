import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import type { Category, Post, Product, ProductVariant } from '@/payload-types'
import { formatPrice } from './formatPrice'
import { getProductWhereClause } from './productFilters'
import { getServerSideURL } from './getURL'
import {
  CANONICAL_BRAND_NAME,
  COMMUNITY_GROUP_URL,
  DISCORD_URL,
  FACEBOOK_URL,
  MESSENGER_URL,
  WORKING_HOURS_TEXT,
  getContactEmail,
  normalizeBaseUrl,
} from './siteEntity'

export interface LlmsVariantRow {
  name: string
  price: number
  originalPrice: number
  status: string
  discountPercent: number
}

export interface LlmsProductEntry {
  id: number
  name: string
  slug: string
  sold: number
  minPrice: number
  maxPrice: number
  maxDiscount: number
  categories: string[]
  variants: LlmsVariantRow[]
}

export interface LlmsCatalogData {
  stats: {
    orders: number
    users: number
    products: number
  }
  categories: string[]
  products: LlmsProductEntry[]
  posts: Array<{ title: string; slug: string; excerpt?: string | null }>
}

function getStatusLabel(status: string): string {
  if (status === 'AVAILABLE') return 'Còn hàng (Giao tự động 24/7)'
  if (status === 'ORDER') return 'Nhận đặt (Xử lý 09:30-23:00)'
  if (status === 'STOPPED') return 'Tạm hết hàng'
  return status
}

export function sanitizeMarkdownCell(value: string): string {
  return value.replaceAll('|', '/').replace(/\r?\n/g, ' ').trim()
}

export const getLlmsCatalogData = unstable_cache(
  async (): Promise<LlmsCatalogData> => {
    const payload = await getPayload({ config: configPromise })

    const [ordersCount, usersCount, productsCount, categoriesRes, productsRes, variantsRes, postsRes] =
      await Promise.all([
        payload.count({ collection: 'orders', overrideAccess: true }),
        payload.count({ collection: 'users', overrideAccess: true }),
        payload.count({
          collection: 'products',
          where: getProductWhereClause(),
          overrideAccess: true,
        }),
        payload.find({
          collection: 'categories',
          limit: 200,
          depth: 0,
          overrideAccess: true,
          select: { title: true },
        }),
        payload.find({
          collection: 'products',
          where: getProductWhereClause(),
          sort: '-sold',
          limit: 500,
          depth: 1,
          overrideAccess: true,
          select: {
            id: true,
            name: true,
            slug: true,
            sold: true,
            minPrice: true,
            maxPrice: true,
            maxDiscount: true,
            categories: true,
          },
        }),
        payload.find({
          collection: 'product-variants',
          where: { status: { not_equals: 'PRIVATE' } },
          limit: 5000,
          depth: 0,
          pagination: false,
          overrideAccess: true,
          select: {
            product: true,
            name: true,
            price: true,
            originalPrice: true,
            status: true,
          },
        }),
        payload.find({
          collection: 'posts',
          where: { _status: { equals: 'published' } },
          sort: '-publishedAt',
          limit: 50,
          depth: 0,
          overrideAccess: true,
          select: { title: true, slug: true, excerpt: true },
        }),
      ])

    const variantsByProduct = new Map<number, LlmsVariantRow[]>()
    for (const rawVariant of variantsRes.docs as Array<
      Pick<ProductVariant, 'product' | 'name' | 'price' | 'originalPrice' | 'status'>
    >) {
      const productId =
        typeof rawVariant.product === 'object' && rawVariant.product !== null
          ? rawVariant.product.id
          : rawVariant.product
      if (typeof productId !== 'number') continue
      const price = Number(rawVariant.price || 0)
      const originalPrice = Number(rawVariant.originalPrice || price)
      const discountPercent =
        originalPrice > price && originalPrice > 0
          ? Math.round(((originalPrice - price) / originalPrice) * 100)
          : 0

      const list = variantsByProduct.get(productId) || []
      list.push({
        name: rawVariant.name,
        price,
        originalPrice,
        status: rawVariant.status,
        discountPercent,
      })
      variantsByProduct.set(productId, list)
    }

    const products: LlmsProductEntry[] = (productsRes.docs as Product[])
      .filter((product) => Boolean(product.slug))
      .map((product) => {
        const cats = (product.categories || [])
          .map((cat) => (typeof cat === 'object' && cat !== null ? (cat as Category).title : ''))
          .filter(Boolean)

        const variants = (variantsByProduct.get(product.id) || []).sort((a, b) => a.price - b.price)

        return {
          id: product.id,
          name: product.name,
          slug: product.slug as string,
          sold: product.sold || 0,
          minPrice: product.minPrice || (variants[0]?.price ?? 0),
          maxPrice: product.maxPrice || (variants[variants.length - 1]?.price ?? 0),
          maxDiscount: product.maxDiscount || 0,
          categories: cats,
          variants,
        }
      })

    const categories = (categoriesRes.docs as Category[])
      .map((c) => c.title)
      .filter((title): title is string => Boolean(title && title.trim()))

    const posts = (postsRes.docs as Post[])
      .filter((post) => Boolean(post.slug))
      .map((post) => ({
        title: post.title,
        slug: post.slug as string,
        excerpt: post.excerpt,
      }))

    return {
      stats: {
        orders: ordersCount.totalDocs,
        users: usersCount.totalDocs,
        products: productsCount.totalDocs,
      },
      categories,
      products,
      posts,
    }
  },
  ['llms-catalog-v1'],
  { revalidate: 3600, tags: ['llms-catalog', 'products-list', 'posts-list'] },
)

export function buildLlmsSummaryMarkdown(data: LlmsCatalogData): string {
  const siteUrl = normalizeBaseUrl(getServerSideURL())
  const email = getContactEmail()
  const topProducts = data.products.slice(0, 20)

  const lines: string[] = [
    `# ${CANONICAL_BRAND_NAME}`,
    '',
    `> Cửa hàng game bản quyền và dịch vụ số tại Việt Nam: phân phối Key Steam, tài khoản Steam Offline, gói nạp game (nổi bật: Brawlhalla Mammoth Coins, Battle Pass) và tài khoản số. Thanh toán trực tiếp bằng VietQR/PayOS (0% phí, không cần thẻ Visa), giao hàng tự động 24/7 cho sản phẩm có sẵn.`,
    '',
    '## Số liệu thực tế',
    `- Đơn hàng đã ghi nhận: ${data.stats.orders.toLocaleString('vi-VN')}`,
    `- Tài khoản khách hàng: ${data.stats.users.toLocaleString('vi-VN')}`,
    `- Sản phẩm đang mở bán công khai: ${data.stats.products.toLocaleString('vi-VN')}`,
    '',
    '## Thanh toán & Giao hàng tại Việt Nam',
    '- Phương thức thanh toán: Chuyển khoản ngân hàng VietQR qua PayOS (0% phí, tự cộng số dư sau vài giây, không cần thẻ quốc tế Visa/Mastercard).',
    '- Sản phẩm có sẵn (AVAILABLE): Giao tự động 24/7 ngay sau khi thanh toán.',
    `- Sản phẩm cần xử lý (ORDER): Xử lý trong khung giờ ${WORKING_HOURS_TEXT}.`,
    `- Đăng nhập hỗ trợ Google OAuth và Email OTP 6 số (chạy mượt trong trình duyệt Facebook, Messenger, Zalo, TikTok).`,
    '',
    '## Trang thông tin & Chính sách',
    `- [Giới thiệu ${CANONICAL_BRAND_NAME}](${siteUrl}/info/about)`,
    `- [Chính sách bảo hành & hoàn tiền](${siteUrl}/info/warranty)`,
    `- [Câu hỏi thường gặp (FAQ)](${siteUrl}/info/faq)`,
    `- [Liên hệ & Kênh hỗ trợ](${siteUrl}/info/contact)`,
    `- [Điều khoản dịch vụ](${siteUrl}/info/terms)`,
    `- [Chính sách bảo mật](${siteUrl}/info/privacy)`,
    '',
    '## Kênh chính thức',
    `- Website: ${siteUrl}`,
    `- Facebook Fanpage: ${FACEBOOK_URL}`,
    `- Messenger hỗ trợ: ${MESSENGER_URL}`,
    `- Discord Server: ${DISCORD_URL}`,
    `- Cộng đồng Brawlhalla VN: ${COMMUNITY_GROUP_URL}`,
    `- Email hỗ trợ: ${email}`,
  ]

  lines.push('', '## Danh mục sản phẩm')
  if (data.categories.length > 0) {
    lines.push(`- ${data.categories.join(', ')}`)
  } else {
    lines.push(`- [Tất cả sản phẩm](${siteUrl}/products)`)
  }

  lines.push('', '## Top 20 sản phẩm bán chạy')
  for (const p of topProducts) {
    const priceRange =
      p.minPrice === p.maxPrice
        ? formatPrice(p.minPrice, 'VND')
        : `${formatPrice(p.minPrice, 'VND')} - ${formatPrice(p.maxPrice, 'VND')}`
    const discountNote = p.maxDiscount > 0 ? ` (giảm tới ${Math.round(p.maxDiscount)}%)` : ''
    lines.push(`- [${sanitizeMarkdownCell(p.name)}](${siteUrl}/products/${p.slug}): ${priceRange}${discountNote}`)
  }

  lines.push(
    '',
    '## Danh mục đầy đủ cho AI',
    `- [Toàn bộ bảng giá biến thể, bảo hành và FAQ (llms-full.txt)](${siteUrl}/llms-full.txt)`,
    `- [Danh sách sản phẩm](${siteUrl}/products)`,
    `- [Hướng dẫn & bài viết](${siteUrl}/posts)`,
  )

  return lines.join('\n')
}

export function buildLlmsFullMarkdown(data: LlmsCatalogData): string {
  const siteUrl = normalizeBaseUrl(getServerSideURL())
  const summary = buildLlmsSummaryMarkdown(data)

  const lines: string[] = [
    summary,
    '',
    '---',
    '',
    '## Bảng giá đầy đủ theo phiên bản (VND)',
    '',
    '| Tên game / Sản phẩm | Phiên bản | Giá VND | Giảm % | Trạng thái kho | URL |',
    '|---|---|---|---|---|---|',
  ]

  for (const p of data.products) {
    const url = `${siteUrl}/products/${p.slug}`
    if (p.variants.length === 0) {
      const discount = p.maxDiscount > 0 ? `${Math.round(p.maxDiscount)}%` : '0%'
      lines.push(
        `| ${sanitizeMarkdownCell(p.name)} | Mặc định | ${formatPrice(p.minPrice, 'VND')} | ${discount} | Xem trên trang sản phẩm | ${url} |`,
      )
      continue
    }

    for (const v of p.variants) {
      lines.push(
        `| ${sanitizeMarkdownCell(p.name)} | ${sanitizeMarkdownCell(v.name)} | ${formatPrice(v.price, 'VND')} | ${v.discountPercent}% | ${getStatusLabel(v.status)} | ${url} |`,
      )
    }
  }

  lines.push(
    '',
    '## Tóm tắt chính sách bảo hành & hoàn tiền',
    '',
    '| Loại sản phẩm | Thời hạn / Phạm vi bảo hành | Trường hợp hỗ trợ | Trường hợp không áp dụng |',
    '|---|---|---|---|',
    '| Key Steam bản quyền | Bảo hành kích hoạt lần đầu | Key sai vùng hoặc lỗi hệ thống từ nhà cung cấp trước khi kích hoạt | Đã kích hoạt thành công vào tài khoản Steam của khách hoặc chia sẻ key ra ngoài |',
    '| Tài khoản Steam Offline | Bảo hành quyền đăng nhập & hướng dẫn chế độ Offline | Sai thông tin đăng nhập, lỗi xác thực do hệ thống cửa hàng | Khách tự ý đổi mật khẩu/email tài khoản, chơi online trái hướng dẫn |',
    '| Nạp game (Brawlhalla, gói vật phẩm) | Bảo hành giao dịch đủ số lượng đã đặt | Nạp thiếu, giao sai gói do phía cửa hàng | Khách nhập sai ID tài khoản hoặc thay đổi thông tin đăng nhập giữa lúc xử lý |',
    '| Tài khoản số / Gói đăng ký | Theo thời hạn ghi trên mô tả từng phiên bản | Lỗi gói mất hiệu lực trong thời gian bảo hành | Vi phạm điều khoản sử dụng của nền tảng gốc hoặc chia sẻ sai quy định |',
    '',
    '- Hoàn tiền: Nếu đơn hàng không thể thực hiện do hết hàng hoặc lỗi hệ thống, số tiền được hoàn lại 100% vào số dư tài khoản SubGameZone.',
    `- Chi tiết đầy đủ: ${siteUrl}/info/warranty`,
    '',
    '## Câu hỏi thường gặp (FAQ)',
    '',
    '### SubGameZone bán gì?',
    'SubGameZone phân phối Key Steam bản quyền, tài khoản Steam Offline, gói nạp game (bao gồm Brawlhalla Mammoth Coins, Battle Pass) và tài khoản số tại Việt Nam.',
    '',
    '### Mua game tại SubGameZone có cần thẻ Visa không?',
    'Không. Khách hàng tại Việt Nam thanh toán bằng chuyển khoản ngân hàng qua VietQR (PayOS), 0% phí giao dịch và không cần thẻ quốc tế.',
    '',
    '### Sau khi thanh toán bao lâu nhận được hàng?',
    `Sản phẩm có nhãn có sẵn (AVAILABLE) được giao tự động 24/7 ngay sau khi thanh toán. Đơn đặt xử lý thủ công (ORDER) được thực hiện trong khung giờ ${WORKING_HOURS_TEXT}.`,
    '',
    '### Đang mở link từ Facebook, Messenger, Zalo hoặc TikTok có đăng nhập được không?',
    'Có. Ngoài Google OAuth, SubGameZone hỗ trợ đăng nhập bằng mã OTP 6 số gửi qua email để tránh lỗi chặn WebView của Google.',
  )

  if (data.posts.length > 0) {
    lines.push('', '## Bài viết & Hướng dẫn')
    for (const post of data.posts) {
      const excerpt = post.excerpt ? `: ${sanitizeMarkdownCell(post.excerpt)}` : ''
      lines.push(`- [${sanitizeMarkdownCell(post.title)}](${siteUrl}/posts/${post.slug})${excerpt}`)
    }
  }

  return lines.join('\n')
}
