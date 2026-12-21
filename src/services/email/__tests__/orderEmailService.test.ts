import { describe, expect, it } from 'vitest'
import {
  buildCompletionAuditUpdate,
  buildOrderCompleteEmailMessage,
  extractOrderDeliveryLines,
} from '../orderEmailService'

export const isFirstCompletionTransition = (previousStatus: string, nextStatus: string) =>
  previousStatus !== 'COMPLETED' && nextStatus === 'COMPLETED'

describe('buildOrderCompleteEmailMessage', () => {
  it('returns null when ordered user has no email', () => {
    const result = buildOrderCompleteEmailMessage({
      order: {
        id: 42,
        quantity: 1,
        deliveryContent: null,
        orderedBy: { id: 7, email: null, name: 'James' },
        productVariant: { id: 9, name: 'Steam Wallet 100K' },
      } as any,
      orderUrl: 'https://subgamezone.com/user/orders/42',
    })

    expect(result).toBeNull()
  })

  it('builds a completion email from a populated order with fallback delivery line', () => {
    const result = buildOrderCompleteEmailMessage({
      order: {
        id: 42,
        quantity: 1,
        deliveryContent: null,
        orderedBy: { id: 7, email: 'james@example.com', name: 'James' },
        productVariant: { id: 9, name: 'Steam Wallet 100K' },
      } as any,
      orderUrl: 'https://subgamezone.com/user/orders/42',
    })

    expect(result?.to).toEqual(['james@example.com'])
    expect(result?.subject).toContain('#42')
    expect(result?.text).toContain('chi tiết đơn hàng')
  })

  it('extracts tableBlock rows from deliveryContent into deliveryLines', () => {
    const lines = extractOrderDeliveryLines({
      id: 99,
      deliveryContent: {
        root: {
          type: 'root',
          children: [
            {
              type: 'block',
              fields: {
                blockType: 'tableBlock',
                columns: [{ header: 'Key' }, { header: 'Region' }],
                rows: [
                  { cells: [{ content: 'ABCDE-12345' }, { content: 'Global' }] },
                ],
              },
            },
          ],
        },
      },
      productVariant: { id: 9, name: 'Steam Key' },
    } as any)

    expect(lines).toEqual(['Key: ABCDE-12345 | Region: Global'])
  })

  it('falls back to productVariant.fixedStock when deliveryContent is empty', () => {
    const lines = extractOrderDeliveryLines({
      id: 100,
      deliveryContent: null,
      productVariant: {
        id: 10,
        name: 'Offline Account',
        fixedStock: {
          root: {
            type: 'root',
            children: [
              {
                type: 'paragraph',
                children: [{ text: 'User: sgz_demo | Pass: demo123' }],
              },
            ],
          },
        },
      },
    } as any)

    expect(lines).toEqual(['User: sgz_demo | Pass: demo123'])
  })
})

describe('buildCompletionAuditUpdate', () => {
  it('treats first transition to COMPLETED as customer-email eligible', () => {
    expect(isFirstCompletionTransition('IN_PROCESS', 'COMPLETED')).toBe(true)
    expect(isFirstCompletionTransition('IN_QUEUE', 'COMPLETED')).toBe(true)
    expect(isFirstCompletionTransition('COMPLETED', 'COMPLETED')).toBe(false)
  })

  it('returns null when order has no form submission', () => {
    expect(buildCompletionAuditUpdate({ id: 42, formSubmission: null } as any, 5)).toBeNull()
  })

  it('builds top-level audit fields without touching submissionData', () => {
    const result = buildCompletionAuditUpdate({ id: 42, formSubmission: 88 } as any, 5)

    expect(result).toMatchObject({
      formSubmissionId: 88,
      data: {
        completedOrder: 42,
        completedBy: 5,
        orderStatusAtCompletion: 'COMPLETED',
      },
    })
    expect(result?.data).not.toHaveProperty('submissionData')
  })
})
