import paymentService from '@/services/payment.service'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    await paymentService.webhookHandle(body)
    return NextResponse.json({ message: 'ok' })
  } catch (error) {
    console.error('[PayOS Webhook] Rejected invalid webhook request:', error instanceof Error ? error.message : error)
    return NextResponse.json({ message: 'Invalid webhook payload' }, { status: 400 })
  }
}
