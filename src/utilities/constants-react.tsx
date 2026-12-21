import { config } from '@/config'
import { Zap, Clock, CheckCircle2 } from 'lucide-react'

export const instantDelivery = (
  <div className="bg-success/10 text-success border border-success/25 text-sm font-medium px-4 py-3 rounded-xl flex items-center gap-2">
    <Zap className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
    <span>Giao hàng tự động ngay sau khi thanh toán.</span>
  </div>
)

export const workingTime = (
  <div className="bg-card text-foreground border border-border text-sm font-medium px-4 py-3 rounded-xl flex items-center gap-2">
    <Clock className="h-4 w-4 shrink-0 text-primary-text" aria-hidden="true" />
    <span>
      Xử lý đơn hàng từ <span className="font-semibold tabular-nums">09:30</span> đến{' '}
      <span className="font-semibold tabular-nums">23:00</span> hằng ngày.
    </span>
  </div>
)

export const thankYouMessage = (
  <div className="bg-card text-foreground border border-border text-sm px-4 py-4 rounded-xl flex flex-col items-center justify-center gap-1.5 text-center">
    <div className="flex items-center gap-2 font-medium">
      <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
      <span>
        Cảm ơn bạn đã mua hàng tại <span className="font-bold">{config.NEXT_PUBLIC_SITE_NAME}</span>.
      </span>
    </div>
    <span className="text-xs text-muted-foreground">
      Cần hỗ trợ kích hoạt? Nhắn trực tiếp qua Messenger hoặc Discord.
    </span>
  </div>
)
