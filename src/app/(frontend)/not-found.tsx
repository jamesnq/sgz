import Link from 'next/link'
import React from 'react'

import { Button } from '@/components/ui/button'
import { Shell } from '@/components/shell'

export default function NotFound() {
  return (
    <Shell className="flex flex-col items-start justify-center py-20 gap-4">
      <h1 className="text-6xl font-bold tracking-tight text-foreground tabular-nums">404</h1>
      <p className="text-base text-muted-foreground max-w-md">
        Đường dẫn không tồn tại hoặc sản phẩm đã được chuyển sang địa chỉ khác.
      </p>
      <div className="flex flex-wrap gap-3 pt-2">
        <Button asChild variant="default">
          <Link href="/">Về trang chủ</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/products">Xem sản phẩm</Link>
        </Button>
      </div>
    </Shell>
  )
}
