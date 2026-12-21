import type { Metadata } from 'next'
import Link from 'next/link'
import { BreadcrumbStructuredData } from '@/components/SEO/BreadcrumbStructuredData'
import { FAQStructuredData, type FAQItem } from '@/components/SEO/FAQStructuredData'
import { getServerSideURL } from '@/utilities/getURL'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import {
  CANONICAL_BRAND_NAME,
  WORKING_HOURS_TEXT,
  getContactEmail,
  normalizeBaseUrl,
} from '@/utilities/siteEntity'

const serverUrl = normalizeBaseUrl(getServerSideURL())

export const metadata: Metadata = {
  title: 'Câu hỏi thường gặp (FAQ)',
  description: `Giải đáp nhanh về cách mua game Steam, thanh toán VietQR không cần thẻ Visa, giao hàng tự động 24/7, đăng nhập Facebook/Zalo và bảo hành tại ${CANONICAL_BRAND_NAME}.`,
  alternates: {
    canonical: `${serverUrl}/info/faq`,
  },
  ...mergeOpenGraph({
    title: `Câu hỏi thường gặp (FAQ) | ${CANONICAL_BRAND_NAME}`,
    description: `Các câu hỏi phổ biến nhất khi mua Key Steam, tài khoản Steam Offline và nạp game tại ${CANONICAL_BRAND_NAME}.`,
    url: `${serverUrl}/info/faq`,
  }),
}

const faqItems: FAQItem[] = [
  {
    question: `${CANONICAL_BRAND_NAME} bán những sản phẩm nào?`,
    answer: `${CANONICAL_BRAND_NAME} phân phối Key Steam bản quyền, tài khoản Steam Offline, gói nạp game (bao gồm Brawlhalla Mammoth Coins, Battle Pass) và một số tài khoản số, gói đăng ký phục vụ giải trí tại Việt Nam.`,
  },
  {
    question: `Mua game tại ${CANONICAL_BRAND_NAME} có cần thẻ Visa hay Mastercard không?`,
    answer:
      'Không. Toàn bộ giao dịch trên website thanh toán bằng chuyển khoản ngân hàng qua VietQR (PayOS) bằng đồng VND, miễn phí giao dịch và tự động cập nhật số dư sau vài giây.',
  },
  {
    question: 'Thanh toán xong bao lâu nhận được sản phẩm?',
    answer: `Sản phẩm có trạng thái Có sẵn (AVAILABLE) được hệ thống giao tự động 24/7 ngay khi thanh toán thành công, hiển thị trực tiếp trong chi tiết đơn hàng và gửi qua email. Sản phẩm cần xử lý thủ công (ORDER) được hoàn tất trong khung giờ ${WORKING_HOURS_TEXT}.`,
  },
  {
    question: 'Tài khoản Steam Offline khác gì Key Steam bản quyền?',
    answer:
      'Key Steam được kích hoạt trực tiếp vào tài khoản Steam cá nhân của bạn và hỗ trợ chơi online nếu game có chế độ multiplayer. Tài khoản Steam Offline là tài khoản dùng chung do cửa hàng cung cấp để tải và chơi phần cốt truyện ở chế độ Offline với chi phí thấp hơn nhiều.',
  },
  {
    question: 'Mở link từ Facebook, Messenger, Zalo hoặc TikTok có đăng nhập được không?',
    answer:
      'Có. Google thường chặn đăng nhập OAuth trong trình duyệt nội bộ (WebView) của Facebook, Zalo và TikTok. Bạn có thể chọn đăng nhập bằng mã OTP 6 số gửi qua email ngay trong hộp thoại đăng nhập mà không cần đổi trình duyệt.',
  },
  {
    question: 'Nếu đơn hàng bị lỗi hoặc hết hàng sau khi chuyển khoản thì xử lý thế nào?',
    answer:
      'Nếu không thể tạo đơn do hết hàng hoặc giá thay đổi ngay thời điểm chuyển khoản, số tiền đã thanh toán vẫn được cộng vào số dư tài khoản của bạn. Nếu đơn hàng đã tạo bị lỗi từ phía cửa hàng, bạn sẽ được đổi mới hoặc hoàn tiền 100% vào số dư theo chính sách bảo hành.',
  },
  {
    question: 'Tôi có thể dùng mã giảm giá trước khi đăng nhập không?',
    answer:
      'Có. Bạn có thể nhập mã voucher hoặc mở link có gắn ?voucher= để kiểm tra mức giảm ngay trên trang sản phẩm trước khi đăng nhập thanh toán.',
  },
  {
    question: `Làm sao để liên hệ hỗ trợ khi cần bảo hành hoặc hỏi về đơn hàng?`,
    answer: `Bạn có thể gửi mã đơn hàng (#ID) qua Facebook Messenger, Discord Server hoặc email ${getContactEmail()}. Đội ngũ hỗ trợ làm việc hằng ngày từ 09:30 đến 23:00.`,
  },
]

export default function FAQPage() {
  return (
    <>
      <BreadcrumbStructuredData
        items={[
          { name: 'Trang chủ', item: '/' },
          { name: 'Câu hỏi thường gặp', item: '/info/faq' },
        ]}
      />
      <FAQStructuredData items={faqItems} />

      <article className="space-y-8">
        <header>
          <h1 className="mb-4">Câu hỏi thường gặp</h1>
          <p className="text-base text-muted-foreground leading-relaxed">
            Tổng hợp câu trả lời ngắn gọn về sản phẩm, thanh toán VietQR, thời gian giao hàng và
            bảo hành tại {CANONICAL_BRAND_NAME}.
          </p>
        </header>

        <div className="space-y-6">
          {faqItems.map((item) => (
            <section key={item.question} className="border-b border-border pb-6 last:border-b-0">
              <h2 className="text-xl mt-0 mb-2">{item.question}</h2>
              <p className="mb-0">{item.answer}</p>
            </section>
          ))}
        </div>

        <p className="text-sm text-muted-foreground">
          Cần kiểm tra trường hợp cụ thể của đơn hàng? Xem{' '}
          <Link href="/info/warranty">Chính sách bảo hành & hoàn tiền</Link> hoặc{' '}
          <Link href="/info/contact">Liên hệ & hỗ trợ</Link>.
        </p>
      </article>
    </>
  )
}
