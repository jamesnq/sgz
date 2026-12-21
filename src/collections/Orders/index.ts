import {
  CollectionAfterChangeHook,
  CollectionBeforeChangeHook,
  FieldHook,
  type Access,
  type CollectionConfig,
} from 'payload'

import { authenticated } from '@/access/authenticated'
import { hasRole, isAutoProcessActor, userHasRole } from '@/access/hasRoles'
import { noOne } from '@/access/noOne'
import { orders, transactions, users } from '@/payload-generated-schema'
import { Order } from '@/payload-types'
import {
  buildCompletionAuditUpdate,
  createDefaultResendEmailProvider,
  createResilientEmailService,
  sendOrderCompletedUserEmail,
} from '@/services/email'
import {
  discordWebhook,
  sendOrderCompletedStaffNotification,
  sendOrderCompletedUserNotification,
  sendOrderRefundedUserNotification,
  sendOrderUpdateRequiredNotification,
  sendOrderUserUpdatedStaffNotification,
} from '@/services/novu.service'
import ConflictsError from '@/utilities/ConflictsError'
import { managerGroup } from '@/utilities/constants'
import { defaultLexicalEditor } from '@/utilities/defaultLexicalEditor'
import { formatPrice } from '@/utilities/formatPrice'
import { eq, sql } from '@payloadcms/db-postgres/drizzle'
import { after } from 'next/server'
import { autoProcessOrderHook } from '@/services/orderProcessing'
import hasRoleOrOrderBy from './access/hasRoleOrOrderBy'

const orderByOrAdmin: Access = async ({ req }) => {
  if (await hasRole(['admin', 'staff'])({ req })) return true
  if (!req.user?.id) return false
  return { orderedBy: { equals: req.user.id } }
}

// hooks
const trackHandlersHook: CollectionBeforeChangeHook<Order> = ({ data, originalDoc, req, operation }) => {
  const user = req.user
  if (operation !== 'update' || !data || !user) return data
  const userId = typeof user === 'object' ? user.id : user

  const currentHandlers = ((data.handlers as Order['handlers']) || originalDoc?.handlers || []).map(
    (handler) => (typeof handler === 'object' ? handler.id : handler),
  )
  const shouldTrackHandler = userHasRole(user, ['admin', 'staff']) || isAutoProcessActor(req)

  if (shouldTrackHandler && !currentHandlers.includes(userId)) {
    data.handlers = Array.from(new Set([...currentHandlers, userId]))
  }
  return data
}

const calculateAnalysisHook: CollectionBeforeChangeHook<Order> = async ({
  data,
  originalDoc,
  req: { payload },
  operation,
}) => {
  if (!data) return data

  // If the supplier field is explicitly being removed or not present on creation
  if (data.supplier === null || (operation === 'create' && !data.supplier)) {
    if (data.totalPrice !== undefined) data.revenue = data.totalPrice
    data.cost = 0
    return data
  }

  // If the supplier field is explicitly being changed to a new supplier
  if (data.supplier && data.supplier !== originalDoc?.supplier) {
    const supplierId = typeof data.supplier === 'object' ? data.supplier.id : data.supplier
    
    // Fallback to originalDoc for fields not within the patch request
    const productVariantPayload = data.productVariant ?? originalDoc?.productVariant
    const productVariantId =
      typeof productVariantPayload === 'object' ? productVariantPayload.id : productVariantPayload
    
    if (!productVariantId) return data;

    const { docs: variantSupplies } = await payload.find({
      collection: 'product-variant-supplies',
      where: {
        supplier: { equals: supplierId },
        productVariant: { equals: productVariantId },
      },
      depth: 0,
      pagination: false,
      overrideAccess: true,
    })
    const variantSupply = variantSupplies[0]
    if (!variantSupply) throw new ConflictsError('Product not found from the supplier')
    if (data.supplierPaid === null || data.supplierPaid === undefined) {
      data.supplierPaid = variantSupply.prepaid
    }
    const currentQuantity = data.quantity ?? originalDoc?.quantity ?? 1
    const currentTotalPrice = data.totalPrice ?? originalDoc?.totalPrice ?? 0

    data.cost = variantSupply.cost * Number(currentQuantity)
    data.revenue = Number(currentTotalPrice) - data.cost
    return data
  }

  return data
}

const orderCompletionEmailService = createResilientEmailService({
  provider: createDefaultResendEmailProvider(),
  enqueueRetry: async () => undefined,
})

const scheduleOrderAfter = (
  req: Parameters<CollectionAfterChangeHook<Order>>[0]['req'],
  message: string,
  task: () => Promise<void>,
) => {
  try {
    after(async () => {
      try {
        await task()
      } catch (error) {
        req.payload.logger.error({
          err: error,
          message,
        })
      }
    })
  } catch (error) {
    req.payload.logger.error({
      err: error,
      message: `Failed to schedule after() callback: ${message}`,
    })
  }
}

const notificationUpdateHook: CollectionAfterChangeHook<Order> = async ({
  previousDoc,
  doc,
  operation,
  req,
}) => {
  if (operation !== 'update' || !previousDoc) return
  const user = req.user
  if (!user) throw new ConflictsError('Not authenticated')
  const userId = typeof user === 'object' ? user.id : user
  if (previousDoc.status != doc.status) {
    if (doc.status === 'USER_UPDATE') {
      await sendOrderUpdateRequiredNotification(doc.id, doc.orderedBy.toString())
    }
    if (
      previousDoc.status === 'USER_UPDATE' &&
      doc.status != 'USER_UPDATE' &&
      userId == doc.orderedBy
    ) {
      await sendOrderUserUpdatedStaffNotification(doc.id)
    }
    const isAutoProcessUser = req.context?.isAutoProcess === true
    const firstCompletedTransition = previousDoc.status !== 'COMPLETED' && doc.status === 'COMPLETED'

    if (firstCompletedTransition) {
      scheduleOrderAfter(
        req,
        `Failed to run completion side effects for order #${doc.id}`,
        async () => {
          let populatedOrder: Order = doc
          const needsPopulate =
            typeof doc.orderedBy !== 'object' ||
            doc.orderedBy === null ||
            typeof doc.productVariant !== 'object' ||
            doc.productVariant === null

          if (needsPopulate) {
            try {
              const fetched = await req.payload.findByID({
                collection: 'orders',
                id: doc.id,
                depth: 1,
                overrideAccess: true,
              })
              if (fetched) {
                populatedOrder = fetched
              }
            } catch (error) {
              req.payload.logger.error({
                err: error,
                message: `Failed to populate order #${doc.id} for completion notifications`,
              })
            }
          }

          const orderedById =
            typeof populatedOrder.orderedBy === 'object' && populatedOrder.orderedBy !== null
              ? populatedOrder.orderedBy.id
              : populatedOrder.orderedBy
          const productVariantName =
            typeof populatedOrder.productVariant === 'object' &&
            populatedOrder.productVariant !== null
              ? populatedOrder.productVariant.name
              : undefined

          if (orderedById) {
            try {
              await sendOrderCompletedUserNotification(
                populatedOrder.id,
                String(orderedById),
                productVariantName,
              )
            } catch (error) {
              req.payload.logger.error({
                err: error,
                message: `Failed to send Novu completion notification for order #${doc.id}`,
              })
            }
          }

          try {
            await sendOrderCompletedUserEmail({
              order: populatedOrder,
              send: (message) => orderCompletionEmailService.send(message),
            })
          } catch (error) {
            req.payload.logger.error({
              err: error,
              message: `Failed to send completion email for order #${doc.id}`,
            })
          }

          try {
            const currentUser = req.user
            const actorId = currentUser && typeof currentUser === 'object' ? currentUser.id : undefined
            const auditUpdate = buildCompletionAuditUpdate(populatedOrder, actorId)

            if (auditUpdate) {
              await req.payload.update({
                collection: 'form-submissions',
                where: { id: { equals: auditUpdate.formSubmissionId } },
                data: auditUpdate.data,
                overrideAccess: true,
                depth: 0,
                limit: 1,
              })
            }
          } catch (error) {
            req.payload.logger.error({
              err: error,
              message: `Failed to update form submission audit for order #${doc.id}`,
            })
          }
        },
      )
    }

    if (previousDoc.status !== 'REFUND' && doc.status === 'REFUND') {
      const orderedById =
        typeof doc.orderedBy === 'object' && doc.orderedBy !== null
          ? doc.orderedBy.id
          : doc.orderedBy
      if (orderedById) {
        await sendOrderRefundedUserNotification(
          doc.id,
          String(orderedById),
          formatPrice(Number(doc.totalPrice || 0)),
        )
      }
    }

    if (doc.status === 'COMPLETED' && previousDoc.status !== 'COMPLETED') {
      if (!isAutoProcessUser) {
        await sendOrderCompletedStaffNotification(doc)
      }
    }
  }
}

const refundHook: FieldHook<Order> = async ({
  data,
  originalDoc,
  value,
  previousValue,
  operation,
  req,
}) => {
  if (operation !== 'update' || !previousValue || !data || previousValue === value) return value
  if (previousValue === 'REFUND' && value !== 'REFUND')
    throw new ConflictsError('Không thể cập nhật trạng thái đơn hàng đã hoàn trả')
  if (previousValue !== 'REFUND' && value === 'REFUND') {
    const orderId = data.id ?? originalDoc?.id
    const orderBy = data.orderedBy ?? originalDoc?.orderedBy
    const totalPrice = data.totalPrice ?? originalDoc?.totalPrice
    const orderById = typeof orderBy === 'object' && orderBy !== null ? orderBy.id : orderBy
    if (!orderId) throw new ConflictsError('Không tìm thấy đơn hàng')
    if (!orderById) throw new ConflictsError('Không tìm thấy người dùng')
    if (totalPrice === undefined || totalPrice === null)
      throw new ConflictsError('Không tìm thấy giá trị đơn hàng')

    // Bind to Payload's active Drizzle transaction session when available
    const sessions = (req.payload.db as unknown as { sessions?: Record<string, { db?: any }> })
      ?.sessions
    const activeTx = req.transactionID ? sessions?.[String(req.transactionID)]?.db : undefined

    const executeRefund = async (db: typeof req.payload.db.drizzle) => {
      // Row-level lock on the order prevents concurrent double-refunds
      const [lockedOrder] = await db
        .select({ id: orders.id, status: orders.status })
        .from(orders)
        .where(eq(orders.id, Number(orderId)))
        .for('update')

      if (!lockedOrder) throw new ConflictsError('Không tìm thấy đơn hàng')
      if (lockedOrder.status === 'REFUND') {
        throw new ConflictsError('Đơn hàng này đã được hoàn trả trước đó')
      }

      const [newUser] = await db
        .update(users)
        .set({ balance: sql`COALESCE(${users.balance}, 0) + ${Number(totalPrice)}` })
        .where(eq(users.id, Number(orderById)))
        .returning({ balance: users.balance, email: users.email })
      if (!newUser || newUser.balance === null || newUser.balance === undefined) {
        throw new ConflictsError('Không tìm thấy người dùng')
      }

      await db.insert(transactions).values({
        amount: Number(totalPrice),
        user: Number(orderById),
        description: `Hoàn trả đơn hàng #${orderId}`,
        balance: newUser.balance,
      })

      return newUser
    }

    const newUser = activeTx
      ? await executeRefund(activeTx)
      : await req.payload.db.drizzle.transaction(async (tx) => executeRefund(tx as any))

    after(async () => {
      try {
        await discordWebhook({
          subject: `Hoàn Trả Đơn Hàng`,
          message: `${newUser.email} \nĐơn hàng: **#${orderId}** \nSố tiền: **${formatPrice(Number(totalPrice))}**`,
          color: '#FF0000',
          channel: 'activities',
        })
      } catch (e) {
        console.error('[refundHook] Discord webhook failed:', e)
      }
    })
  }

  return value
}

// TODO add customer review when complete order

export const Orders: CollectionConfig = {
  slug: 'orders',
  access: {
    read: orderByOrAdmin,
    update: hasRoleOrOrderBy(['admin', 'staff']),
    create: authenticated,
    delete: hasRole(['admin']),
  },
  hooks: {
    beforeChange: [trackHandlersHook, calculateAnalysisHook] as CollectionBeforeChangeHook<Order>[],
    afterChange: [notificationUpdateHook, autoProcessOrderHook] as CollectionAfterChangeHook<Order>[],
  },
  admin: {
    defaultColumns: [
      'id',
      'status',
      'orderedBy',
      'productVariant',
      'quantity',
      'totalPrice',
      'createdAt',
    ],
    useAsTitle: 'id',
    group: managerGroup,
  },
  fields: [
    {
      name: 'partnerOrderKey',
      type: 'text',
      unique: true,
      admin: { hidden: true },
      access: { create: noOne, update: noOne, read: noOne },
    },
    {
      name: 'partnerRequestHash',
      type: 'text',
      admin: { hidden: true },
      access: { create: noOne, update: noOne, read: noOne },
    },
    {
      name: 'note',
      type: 'richText',
      admin: {
        description: 'Internal note only admin and staff can see',
      },
      editor: defaultLexicalEditor,
      access: {
        create: hasRole(['admin', 'staff']),
        read: hasRole(['admin', 'staff']),
        update: hasRole(['admin', 'staff']),
      },
    },
    {
      name: 'message',
      type: 'richText',
      admin: {
        description: 'Message want to send to customer',
      },
      editor: defaultLexicalEditor,
      access: {
        create: hasRole(['admin', 'staff']),
        update: hasRole(['admin', 'staff']),
      },
    },
    {
      name: 'deliveryContent',
      type: 'richText',
      admin: {
        description: 'Delivery content like key, account,...',
      },
      editor: defaultLexicalEditor,
      access: {
        create: hasRole(['admin', 'staff']),
        update: hasRole(['admin', 'staff']),
      },
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'IN_QUEUE',
      access: {
        create: hasRole(['admin', 'staff']),
        update: hasRole(['admin', 'staff']),
      },
      hooks: {
        beforeChange: [refundHook],
      },
      options: [
        { value: 'IN_QUEUE', label: 'In Queue' },
        { value: 'IN_PROCESS', label: 'In Process' },
        { value: 'USER_UPDATE', label: 'User Update' },
        { value: 'COMPLETED', label: 'Completed' },
        { value: 'REFUND', label: 'Refund' },
      ],
      required: true,
    },
    {
      name: 'orderedBy',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      admin: {
        readOnly: true,
      },
      access: {
        create: noOne,
        update: noOne,
      },
    },
    {
      name: 'handlers',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      hasMany: true,
      defaultValue: [],
      admin: {
        readOnly: true,
      },
      access: {
        create: noOne,
        update: noOne,
      },
    },
    {
      name: 'productVariant',
      type: 'relationship',
      relationTo: 'product-variants',
      required: true,
      access: {
        update: noOne,
        create: noOne,
      },
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'formSubmission',
      type: 'relationship',
      relationTo: 'form-submissions',
      admin: {
        readOnly: true,
      },
      access: {
        create: noOne,
        update: noOne,
      },
    },
    {
      name: 'subTotal',
      type: 'number',
      required: true,
      access: {
        create: noOne,
        update: noOne,
      },
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'totalDiscount',
      type: 'number',
      required: true,
      access: {
        create: noOne,
        update: noOne,
      },
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'totalPrice',
      type: 'number',
      required: true,
      access: {
        create: noOne,
        update: noOne,
      },
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'quantity',
      type: 'number',
      required: true,
      access: {
        create: noOne,
        update: noOne,
      },
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'supplier',
      type: 'relationship',
      relationTo: 'suppliers',
      access: {
        read: hasRole(['admin']),
        create: hasRole(['admin']),
        update: hasRole(['admin']),
      },
    },
    {
      name: 'supplierPaid',
      type: 'checkbox',
      access: {
        read: hasRole(['admin']),
        create: hasRole(['admin']),
        update: hasRole(['admin']),
      },
    },
    {
      name: 'cost',
      type: 'number',
      access: {
        read: hasRole(['admin']),
        create: hasRole(['admin']),
        update: hasRole(['admin']),
      },
    },
    {
      name: 'revenue',
      type: 'number',
      access: {
        read: hasRole(['admin']),
        create: hasRole(['admin']),
        update: hasRole(['admin']),
      },
    },
    {
      name: 'voucher',
      type: 'relationship',
      relationTo: 'vouchers',
      admin: {
        readOnly: true,
      },
      access: {
        create: noOne,
        update: noOne,
      },
    },
    {
      name: 'voucherDiscount',
      type: 'number',
      admin: {
        readOnly: true,
        description: 'Số tiền giảm từ voucher',
      },
      access: {
        create: noOne,
        update: noOne,
      },
    },
    // --- Affiliate Tracking ---
    {
      name: 'affiliateUser',
      type: 'relationship',
      relationTo: 'users',
      admin: {
        readOnly: true,
        description: 'Người sáng tạo nội dung nhận hoa hồng',
      },
      access: {
        read: hasRole(['admin']),
        create: noOne,
        update: noOne,
      },
    },
    {
      name: 'affiliateCommission',
      type: 'number',
      admin: {
        readOnly: true,
        description: 'Số tiền hoa hồng affiliate (VND)',
      },
      access: {
        read: hasRole(['admin']),
        create: noOne,
        update: noOne,
      },
    },
    {
      name: 'affiliatePaid',
      type: 'checkbox',
      defaultValue: false,
      access: {
        read: hasRole(['admin']),
        create: hasRole(['admin']),
        update: hasRole(['admin']),
      },
      admin: {
        description: 'Đánh dấu đã thanh toán hoa hồng cho affiliate',
      },
    },
  ],
  timestamps: true,
}
