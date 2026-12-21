import type { EmailMessage } from './types'

const brandName = 'SubGameZone'

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function createEmailOtpMessage(args: {
  email: string
  otp: string
  expiresMinutes: number
}): EmailMessage {
  const safeOtp = escapeHtml(args.otp)

  return {
    category: 'transactional',
    template: 'email-otp-login',
    to: [args.email],
    subject: `Mã đăng nhập ${brandName}: ${args.otp}`,
    html: `
      <html>
        <body style="margin:0;padding:24px;background:#f3f4f6;font-family:Arial,sans-serif;color:#111827">
          <div style="display:none;max-height:0;overflow:hidden">Mã xác thực đăng nhập ${brandName} của bạn là ${safeOtp}</div>
          <div style="max-width:520px;margin:0 auto;background:#ffffff;padding:32px;border-radius:16px">
            <p style="font-size:14px;color:#6b7280;margin:0 0 12px">${brandName}</p>
            <h1 style="margin:0 0 16px;font-size:22px;color:#111827">Mã xác thực đăng nhập</h1>
            <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#374151">
              Nhập mã 6 chữ số dưới đây để đăng nhập vào tài khoản ${brandName} của bạn. Mã có hiệu lực trong ${args.expiresMinutes} phút.
            </p>
            <div style="margin:24px 0;padding:18px 24px;background:#f9fafb;border:1px solid #e5e7eb;border-radius:12px;text-align:center">
              <span style="font-family:monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#111827">${safeOtp}</span>
            </div>
            <p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280">
              Không chia sẻ mã này với bất kỳ ai. Nếu bạn không yêu cầu đăng nhập, hãy bỏ qua email này.
            </p>
          </div>
        </body>
      </html>
    `,
    text: [
      `Mã đăng nhập ${brandName}: ${args.otp}`,
      `Mã có hiệu lực trong ${args.expiresMinutes} phút.`,
      'Không chia sẻ mã này với bất kỳ ai. Nếu bạn không yêu cầu đăng nhập, hãy bỏ qua email này.',
    ].join('\n'),
    tags: [
      { name: 'category', value: 'transactional' },
      { name: 'template', value: 'email-otp-login' },
    ],
  }
}
