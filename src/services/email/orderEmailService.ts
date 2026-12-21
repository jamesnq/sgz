import type { Order, ProductVariant, TableBlock } from '@/payload-types'
import { getServerSideURL } from '@/utilities/getURL'
import type { EmailMessage } from './types'
import { createOrderCompleteDeliveryEmail } from './templates'

function extractLexicalDeliveryLines(content: unknown): string[] {
  if (!content || typeof content !== 'object') return []
  const root = (content as { root?: { children?: unknown[] } }).root
  if (!root || !Array.isArray(root.children)) return []

  const lines: string[] = []

  const collectText = (node: any): string => {
    if (!node) return ''
    if (typeof node.text === 'string') return node.text
    if (node.type === 'linebreak') return ' '
    if (Array.isArray(node.children)) {
      return node.children.map((child: any) => collectText(child)).join('')
    }
    return ''
  }

  const walk = (node: any) => {
    if (!node || typeof node !== 'object') return

    if (node.type === 'block' && node.fields?.blockType === 'tableBlock') {
      const table = node.fields as TableBlock
      const headers = (table.columns || []).map((col) => col.header || '').filter(Boolean)
      for (const row of table.rows || []) {
        const pairs = (row.cells || [])
          .map((cell, idx) => {
            const value = typeof cell?.content === 'string' ? cell.content.trim() : ''
            if (!value) return ''
            const header = headers[idx]
            return header ? `${header}: ${value}` : value
          })
          .filter(Boolean)
        if (pairs.length > 0) {
          lines.push(pairs.join(' | '))
        }
      }
      return
    }

    if (node.type === 'paragraph' || node.type === 'heading' || node.type === 'listitem') {
      const text = collectText(node).trim()
      if (text) {
        lines.push(text)
      }
      return
    }

    if (Array.isArray(node.children)) {
      for (const child of node.children) {
        walk(child)
      }
    }
  }

  for (const child of root.children) {
    walk(child)
  }

  return lines
}

export function extractOrderDeliveryLines(order: Order): string[] {
  const fromDeliveryContent = extractLexicalDeliveryLines(order.deliveryContent)
  if (fromDeliveryContent.length > 0) {
    return fromDeliveryContent
  }

  const productVariant = order.productVariant as ProductVariant | number | null | undefined
  if (productVariant && typeof productVariant === 'object' && productVariant.fixedStock) {
    const fromFixedStock = extractLexicalDeliveryLines(productVariant.fixedStock)
    if (fromFixedStock.length > 0) {
      return fromFixedStock
    }
  }

  return ['Thông tin giao hàng đã được cập nhật trong chi tiết đơn hàng trên website.']
}

export function buildOrderCompleteEmailMessage(args: { order: Order; orderUrl?: string }) {
  const user = args.order.orderedBy
  const productVariant = args.order.productVariant

  if (!user || typeof user !== 'object' || !user.email) {
    return null
  }

  const productName =
    typeof productVariant === 'object' ? productVariant.name : `Đơn hàng #${args.order.id}`

  return createOrderCompleteDeliveryEmail({
    customerName: user.email,
    email: user.email,
    orderId: args.order.id,
    productName,
    quantity: args.order.quantity || 1,
    deliveryLines: extractOrderDeliveryLines(args.order),
    orderUrl: args.orderUrl,
  })
}

export function buildCompletionAuditUpdate(order: Order, actorId?: number | null) {
  const formSubmission = order.formSubmission
  const formSubmissionId =
    formSubmission && typeof formSubmission === 'object' ? formSubmission.id : formSubmission
  if (!formSubmissionId) {
    return null
  }

  return {
    formSubmissionId,
    data: {
      completedOrder: order.id,
      completedAt: new Date().toISOString(),
      completedBy: actorId ?? undefined,
      orderStatusAtCompletion: 'COMPLETED' as const,
    },
  }
}

export async function sendOrderCompletedUserEmail(args: {
  order: Order
  send: (message: EmailMessage) => Promise<unknown>
}) {
  const message = buildOrderCompleteEmailMessage({
    order: args.order,
    orderUrl: `${getServerSideURL()}/user/orders/${args.order.id}`,
  })

  if (!message) {
    return { skipped: true as const }
  }

  await args.send(message)
  return { skipped: false as const }
}
