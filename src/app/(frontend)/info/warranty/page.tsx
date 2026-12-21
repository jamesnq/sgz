import type { Metadata } from 'next'
import Link from 'next/link'
import { BreadcrumbStructuredData } from '@/components/SEO/BreadcrumbStructuredData'
import { HowToStructuredData } from '@/components/SEO/HowToStructuredData'
import { getServerSideURL } from '@/utilities/getURL'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import {
  CANONICAL_BRAND_NAME,
  WORKING_HOURS_TEXT,
  normalizeBaseUrl,
} from '@/utilities/siteEntity'

const serverUrl = normalizeBaseUrl(getServerSideURL())

export const metadata: Metadata = {
  title: 'Chính sách bảo hành & hoàn tiền',
  description: `Bảng quy định bảo hành, đổi mới và hoàn tiền cho Key Steam, tài khoản Steam Offline, gói nạp game và tài khoản số tại ${CANONICAL_BRAND_NAME}.`,
  alternates: {
    canonical: `${serverUrl}/info/warranty`,
  },
  ...mergeOpenGraph({
    title: `Chính sách bảo hành & hoàn tiền | ${CANONICAL_BRAND_NAME}`,
    description: `Quyền lợi bảo hành và quy trình hoàn tiền rõ ràng cho từng nhóm sản phẩm tại ${CANONICAL_BRAND_NAME}.`,
    url: `${serverUrl}/info/warranty`,
  }),
}

const warrantySteps = [
  {
    name: 'Chuẩn bị mã đơn hàng',
    text: 'Mở mục Đơn hàng trong tài khoản SubGameZone để lấy mã đơn (#ID) và chụp màn hình lỗi phát sinh (nếu có).',
    url: `${serverUrl}/user/orders`,
  },
  {
    name: 'Liên hệ kênh hỗ trợ chính thức',
    text: `Gửi mã đơn hàng kèm mô tả lỗi qua Messenger, Discord hoặc email trong khung giờ ${WORKING_HOURS_TEXT}.`,
    url: `${serverUrl}/info/contact`,
  },
  {
    name: 'Đối chiếu và xử lý',
    text: 'Đội ngũ kỹ thuật kiểm tra trạng thái đơn hàng, cấp lại thông tin hợp lệ hoặc hoàn tiền 100% vào số dư tài khoản nếu lỗi thuộc về phía cửa hàng.',
  },
]

export default function WarrantyPage() {
  return (
    <>
      <BreadcrumbStructuredData
        items={[
          { name: 'Trang chủ', item: '/' },
          { name: 'Bảo hành & Hoàn tiền', item: '/info/warranty' },
        ]}
      />
      <HowToStructuredData
        name={`Cách yêu cầu bảo hành hoặc hoàn tiền tại ${CANONICAL_BRAND_NAME}`}
        description="Quy trình 3 bước gửi yêu cầu kiểm tra, đổi sản phẩm hoặc hoàn tiền đơn hàng."
        steps={warrantySteps}
      />

      <article className="space-y-8">
        <header>
          <h1 className="mb-4">Chính sách bảo hành và hoàn tiền</h1>
          <p className="text-base text-foreground/90 leading-relaxed">
            Mỗi nhóm sản phẩm tại {CANONICAL_BRAND_NAME} có phạm vi bảo hành riêng ghi rõ trên
            trang chi tiết sản phẩm. Khi đơn hàng phát sinh lỗi từ phía cửa hàng hoặc hết hàng sau
            khi thanh toán, bạn được đổi sản phẩm tương đương hoặc hoàn lại 100% giá trị đơn vào số
            dư tài khoản {CANONICAL_BRAND_NAME}.
          </p>
        </header>

        <section>
          <h2>Ma trận bảo hành theo loại sản phẩm</h2>
          <div className="not-prose overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-sm">
              <thead className="bg-secondary/50 text-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold min-w-[160px]">Loại sản phẩm</th>
                  <th className="px-4 py-3 font-semibold min-w-[160px]">Thời hạn / Phạm vi</th>
                  <th className="px-4 py-3 font-semibold min-w-[200px]">Được bảo hành</th>
                  <th className="px-4 py-3 font-semibold min-w-[200px]">Không áp dụng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-muted-foreground align-top">
                <tr>
                  <td className="px-4 py-3 font-medium text-foreground">Key Steam bản quyền</td>
                  <td className="px-4 py-3">Bảo hành kích hoạt lần đầu</td>
                  <td className="px-4 py-3">
                    Key không hợp lệ, sai vùng so với mô tả, hoặc đã được sử dụng trước thời điểm
                    giao hàng (cần ảnh chụp lỗi kèm mã đơn).
                  </td>
                  <td className="px-4 py-3">
                    Key đã kích hoạt thành công vào tài khoản Steam của khách, máy không đủ cấu
                    hình, hoặc chia sẻ key cho bên thứ ba.
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-foreground">Tài khoản Steam Offline</td>
                  <td className="px-4 py-3">Hỗ trợ đăng nhập & kích hoạt lại theo mô tả từng gói</td>
                  <td className="px-4 py-3">
                    Sai thông tin đăng nhập, mất quyền truy cập game do thay đổi từ phía cửa hàng,
                    hoặc cần cấp lại mã xác thực khi cài lại máy hợp lệ.
                  </td>
                  <td className="px-4 py-3">
                    Tự ý đổi mật khẩu/email, bật chế độ online trái hướng dẫn, dùng cheat hoặc chia
                    sẻ tài khoản cho người khác.
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-foreground">Nạp game (Brawlhalla, gói vật phẩm)</td>
                  <td className="px-4 py-3">Bảo hành đủ số lượng vật phẩm của đơn đã thanh toán</td>
                  <td className="px-4 py-3">
                    Giao thiếu số lượng, nạp nhầm gói hoặc lỗi giao dịch từ phía cửa hàng.
                  </td>
                  <td className="px-4 py-3">
                    Khách nhập sai thông tin tài khoản nhận hàng, đổi mật khẩu/bật chặn đăng nhập
                    trong lúc đơn đang xử lý.
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-foreground">Tài khoản số & Gói đăng ký</td>
                  <td className="px-4 py-3">Theo số ngày/tháng ghi ở tên phiên bản</td>
                  <td className="px-4 py-3">
                    Gói mất hiệu lực giữa chừng hoặc sai thông tin truy cập không do lỗi người dùng.
                  </td>
                  <td className="px-4 py-3">
                    Vi phạm điều khoản sử dụng của nền tảng gốc hoặc chia sẻ quá số thiết bị quy
                    định.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2>Quy định hoàn tiền</h2>
          <ul>
            <li>
              <strong>Hết hàng hoặc lỗi hệ thống:</strong> Nếu đơn hàng đã thanh toán nhưng không
              thể thực hiện, toàn bộ số tiền đơn hàng được hoàn lại vào số dư ví{' '}
              {CANONICAL_BRAND_NAME} để bạn đặt sản phẩm khác.
            </li>
            <li>
              <strong>Thanh toán PayOS chưa tự tạo đơn:</strong> Trong trường hợp giá thay đổi,
              voucher hết lượt hoặc sản phẩm hết kho ngay lúc chuyển khoản hoàn tất, khoản tiền đã
              chuyển vẫn nằm nguyên trong số dư tài khoản của bạn.
            </li>
            <li>
              <strong>Sản phẩm đã giao thành công:</strong> Key và thông tin tài khoản số đã hiển
              thị cho người mua không thể thu hồi, nên không áp dụng hoàn tiền theo nhu cầu đổi ý.
            </li>
            <li>
              <strong>Lưu ý số dư ví:</strong> Theo{' '}
              <Link href="/info/terms">Điều khoản dịch vụ</Link>, tiền đã nạp vào số dư tài khoản
              chỉ dùng để mua sản phẩm trên website và không rút ra tiền mặt.
            </li>
          </ul>
        </section>

        <section>
          <h2>Quy trình gửi yêu cầu bảo hành (3 bước)</h2>
          <ol>
            {warrantySteps.map((step) => (
              <li key={step.name}>
                <strong>{step.name}:</strong> {step.text}
              </li>
            ))}
          </ol>
          <p>
            Bạn có thể truy cập trang <Link href="/info/contact">Liên hệ & hỗ trợ</Link> để nhắn
            trực tiếp qua Messenger, Discord hoặc email.
          </p>
        </section>
      </article>
    </>
  )
}
