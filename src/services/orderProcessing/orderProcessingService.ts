import { config } from '@/config'
import { orders, stocks } from '@/payload-generated-schema'
import { Order, ProductVariant, Stock } from '@/payload-types'
import {
  sendOrderCompletedNotification,
  sendProductOutOfStockNotification,
} from '@/services/novu.service'
import { createRichTextWithTable } from '@/utilities/RichTextHelper'
import payloadConfig from '@payload-config'
import { and, desc, eq, inArray, isNull } from '@payloadcms/db-postgres/drizzle'
import { hasText } from '@payloadcms/richtext-lexical/shared'
import { BasePayload, getPayload, type PayloadRequest } from 'payload'
import { BaseMetadataSchema, OrderProcessor, ProcessResult } from './types'

const AUTO_PROCESS_SKIPPED_MESSAGE = 'Order is no longer IN_QUEUE, auto-processing skipped'

type InternalProcessResult = ProcessResult & {
  completedOrder?: Order
}

type AutoProcessUser = {
  id: number
  collection: 'users'
}

type PayloadUpdateError = {
  id?: number | string
  isPublic?: boolean
  message?: string
}

const getAutoProcessUser = (): AutoProcessUser => ({
  id: config.AUTO_PROCESS_USER_ID,
  collection: 'users',
})

const getAutoProcessReq = (transactionID: string | number, user = getAutoProcessUser()) => {
  return {
    transactionID,
    user: user as unknown as PayloadRequest['user'],
  } as Partial<PayloadRequest>
}

const serializePayloadUpdateErrors = (errors: unknown): PayloadUpdateError[] => {
  if (!Array.isArray(errors)) return []

  return errors.map((error) => {
    if (error && typeof error === 'object') {
      const payloadError = error as PayloadUpdateError
      return {
        id: payloadError.id,
        isPublic: payloadError.isPublic,
        message: payloadError.message || JSON.stringify(error),
      }
    }

    return {
      message: String(error),
    }
  })
}

const formatPayloadUpdateErrorMessage = (errors: PayloadUpdateError[]): string =>
  errors.map((error) => error.message || 'Unknown Payload update error').join('; ')

export class OrderProcessingService {
  private processors: Map<string, OrderProcessor> = new Map()

  constructor() {
    // Register processors for different product types
  }

  /**
   * Register a processor for a specific product type
   * @param type - The product type identifier
   * @param processor - The processor implementation for the product type
   */
  public registerProcessor(type: string, processor: OrderProcessor): void {
    this.processors.set(type, processor)
  }

  /**
   * Process an order based on its product type
   * This is the main entry point for order processing that:
   * 1. Retrieves the order from the database
   * 2. Determines the appropriate processing method based on product variant
   * 3. Processes the order using either built-in logic or a specialized processor
   * 4. Updates the order status and related entities
   *
   * @param orderId - The ID of the order to process
   * @returns ProcessResult indicating success or failure with relevant details
   */
  public async processOrder(orderId: number): Promise<ProcessResult> {
    const payload = await getPayload({ config: payloadConfig })
    const transactionID = await payload.db.beginTransaction()
    if (!transactionID) {
      return {
        success: false,
        message: 'Failed to start transaction',
      }
    }

    let committed = false
    try {
      // Lock the order row within this transaction to serialize concurrent processing
      const activeTx = this.getActiveDrizzleTx(payload, transactionID)
      if (activeTx) {
        const [lockedOrder] = await activeTx
          .select({ id: orders.id, status: orders.status })
          .from(orders)
          .where(eq(orders.id, orderId))
          .for('update')

        if (!lockedOrder) {
          return {
            success: false,
            message: 'Order not found',
          }
        }
        if (lockedOrder.status !== 'IN_QUEUE') {
          return {
            success: false,
            message: `Order status is ${lockedOrder.status}, only IN_QUEUE orders can be auto-processed`,
          }
        }
      }

      const order = await this.fetchOrder(payload, orderId, transactionID)
      const productVariant = order.productVariant

      if (order.status !== 'IN_QUEUE') {
        return {
          success: false,
          message: `Order status is ${order.status}, only IN_QUEUE orders can be auto-processed`,
        }
      }

      if (!productVariant || typeof productVariant === 'number') {
        return {
          success: false,
          message: 'Product variant not populated or is only an ID reference',
        }
      }

      if (productVariant.status !== 'AVAILABLE') {
        return {
          success: false,
          message: `Product variant status is ${productVariant.status}, only AVAILABLE products can be auto-processed`,
        }
      }

      if (productVariant.fixedStock && hasText(productVariant.fixedStock)) {
        const completedOrder = await this.updateOrderToCompleted(payload, {
          orderId,
          transactionID,
          deliveryContent: productVariant.fixedStock,
          logContext: 'fixed-stock auto-delivery',
        })

        if (!completedOrder) {
          return {
            success: false,
            message: AUTO_PROCESS_SKIPPED_MESSAGE,
          }
        }

        await payload.db.commitTransaction(transactionID)
        committed = true
        await sendOrderCompletedNotification(completedOrder)

        return {
          success: true,
          message: 'Fixed stock delivered successfully',
        }
      }

      if (productVariant.autoProcess) {
        const result = await this.handleAutoProcess(
          payload,
          order,
          productVariant,
          orderId,
          transactionID,
        )

        if (result !== null) {
          if (result.success) {
            await payload.db.commitTransaction(transactionID)
            committed = true
            if (result.completedOrder) {
              await sendOrderCompletedNotification(result.completedOrder)
            }
          }
          return this.toProcessResult(result)
        }
      }

      const typeResult = await this.processWithTypeProcessor(
        payload,
        order,
        productVariant,
        orderId,
        transactionID,
      )

      if (typeResult.success) {
        await payload.db.commitTransaction(transactionID)
        committed = true
        if (typeResult.completedOrder) {
          await sendOrderCompletedNotification(typeResult.completedOrder)
        }
      }
      return this.toProcessResult(typeResult)
    } catch (error) {
      return {
        success: false,
        message: `Failed to process order: ${error instanceof Error ? error.message : 'Unknown error'}`,
      }
    } finally {
      if (!committed) {
        try {
          await payload.db.rollbackTransaction(transactionID)
        } catch (e) {
          console.error(`[OrderProcessingService] Failed to rollback transaction ${transactionID}:`, e)
        }
      }
    }
  }

  private getActiveDrizzleTx(payload: BasePayload, transactionID: string | number) {
    const sessions = (payload.db as unknown as { sessions?: Record<string, { db?: any }> })
      ?.sessions
    return sessions?.[String(transactionID)]?.db
  }

  private toProcessResult(result: InternalProcessResult): ProcessResult {
    const { completedOrder: _completedOrder, ...processResult } = result
    return processResult
  }

  /**
   * Fetch an order from the database with necessary related data
   * @param payload - Payload CMS instance
   * @param orderId - The ID of the order to fetch
   * @param transactionID - Current transaction ID
   * @returns The order object with populated relations
   */
  private async fetchOrder(payload: BasePayload, orderId: number, transactionID: string | number) {
    const autoProcessUser = getAutoProcessUser()

    return await payload.findByID({
      collection: 'orders',
      id: orderId,
      user: autoProcessUser as any,
      depth: 1,
      overrideAccess: true, // Guarantees all relation fields like fixedStock are unconditionally surfaced
      req: getAutoProcessReq(transactionID, autoProcessUser),
      context: { isAutoProcess: true },
    })
  }

  /**
   * Handle orders with autoProcess setting
   * Currently supports 'key' type auto processing which assigns stock items to the order
   *
   * @param payload - Payload CMS instance
   * @param order - The order to process
   * @param productVariant - The product variant associated with the order
   * @param orderId - The ID of the order
   * @param transactionID - Current transaction ID
   * @returns ProcessResult if processing is complete, null if should continue to type processor
   */
  private async handleAutoProcess(
    payload: BasePayload,
    order: Order,
    productVariant: ProductVariant,
    orderId: number,
    transactionID: string | number,
  ): Promise<InternalProcessResult | null> {
    if (productVariant.autoProcess === 'direct') {
      const completedOrder = await this.updateOrderToCompleted(payload, {
        orderId,
        transactionID,
        logContext: 'direct auto-process',
      })

      if (!completedOrder) {
        return {
          success: false,
          message: AUTO_PROCESS_SKIPPED_MESSAGE,
        }
      }

      return {
        success: true,
        message: 'Order completed directly',
        completedOrder,
      }
    }

    if (productVariant.autoProcess === 'key') {
      const activeTx = this.getActiveDrizzleTx(payload, transactionID)
      let stocksAvailable: Stock[]

      if (activeTx) {
        // Lock unclaimed stock rows with FOR UPDATE SKIP LOCKED to prevent concurrent overselling
        const lockedRows = await activeTx
          .select({
            id: stocks.id,
            data: stocks.data,
            productVariant: stocks.productVariant,
            order: stocks.order,
          })
          .from(stocks)
          .where(and(eq(stocks.productVariant, productVariant.id), isNull(stocks.order)))
          .orderBy(desc(stocks.createdAt))
          .limit(order.quantity)
          .for('update', { skipLocked: true })

        stocksAvailable = lockedRows as unknown as Stock[]
      } else {
        const { docs } = await payload.find({
          collection: 'stocks',
          where: { productVariant: { equals: productVariant.id }, order: { equals: null } },
          limit: order.quantity,
          sort: '-createdAt',
          req: { transactionID },
        })
        stocksAvailable = docs
      }

      if (stocksAvailable.length < order.quantity) {
        return {
          success: false,
          message: 'Not enough stocks available',
        }
      }

      const completedOrder = await this.processKeyType(
        payload,
        order,
        productVariant,
        stocksAvailable,
        orderId,
        transactionID,
      )

      if (!completedOrder) {
        return {
          success: false,
          message: AUTO_PROCESS_SKIPPED_MESSAGE,
        }
      }

      return {
        success: true,
        message: 'Stocks processed successfully',
        completedOrder,
      }
    }

    return null
  }

  /**
   * Process a key-type order by assigning stock items and updating related entities
   *
   * @param payload - Payload CMS instance
   * @param order - The order to process
   * @param productVariant - The product variant associated with the order
   * @param stocksAvailable - Available stock items to assign
   * @param orderId - The ID of the order
   * @param transactionID - Current transaction ID
   */
  private async processKeyType(
    payload: BasePayload,
    order: Order,
    productVariant: ProductVariant,
    stocksAvailable: Stock[],
    orderId: number,
    transactionID: string | number,
  ): Promise<Order | null> {
    if (stocksAvailable.length < order.quantity) {
      throw new Error('Not enough stocks available')
    }

    const headers = Array.from(
      new Set(stocksAvailable.flatMap((stock) => Object.keys(stock.data || {}))),
    )
    const deliveryContent: any = createRichTextWithTable({
      columns: headers.map((header) => ({ header })),
      rows: stocksAvailable.map((stock) => ({
        cells: headers.map((header) => ({ content: (stock.data as any)[header] })),
      })),
    })

    const stockIds = stocksAvailable.map((stock) => stock.id)
    const activeTx = this.getActiveDrizzleTx(payload, transactionID)

    if (activeTx) {
      // Atomically claim only unclaimed stock rows and verify exact count
      const claimedRows = await activeTx
        .update(stocks)
        .set({ order: order.id })
        .where(and(inArray(stocks.id, stockIds), isNull(stocks.order)))
        .returning({ id: stocks.id })

      if (claimedRows.length !== order.quantity) {
        throw new Error('Concurrent stock conflict: failed to claim requested stock quantity')
      }
    } else {
      const autoProcessUser = getAutoProcessUser()
      await payload.update({
        collection: 'stocks',
        where: {
          and: [
            {
              id: {
                in: stockIds,
              },
            },
            {
              order: {
                equals: null,
              },
            },
          ],
        },
        data: {
          order: order.id,
        },
        user: autoProcessUser as any,
        req: getAutoProcessReq(transactionID, autoProcessUser),
        context: { isAutoProcess: true },
        overrideAccess: true,
      })
    }

    await this.updateProductVariantStockStatus(payload, productVariant, transactionID)

    return await this.updateOrderToCompleted(payload, {
      orderId,
      transactionID,
      deliveryContent,
      logContext: 'key auto-process',
    })
  }

  private async updateOrderToCompleted(
    payload: BasePayload,
    {
      orderId,
      transactionID,
      deliveryContent,
      logContext,
    }: {
      orderId: number
      transactionID: string | number
      deliveryContent?: Order['deliveryContent']
      logContext: string
    },
  ): Promise<Order | null> {
    const updatePayload: Partial<Order> = {
      status: 'COMPLETED',
    }

    if (deliveryContent !== undefined) {
      updatePayload.deliveryContent = deliveryContent
    }

    console.log('[OrderProcessingService] Attempting completed status update', {
      orderId,
      transactionID,
      status: updatePayload.status,
      hasDeliveryContent: deliveryContent !== undefined,
      logContext,
    })

    try {
      const autoProcessUser = getAutoProcessUser()
      const result = await payload.update({
        collection: 'orders',
        where: {
          and: [{ id: { equals: orderId } }, { status: { equals: 'IN_QUEUE' } }],
        },
        data: updatePayload,
        user: autoProcessUser as any,
        req: getAutoProcessReq(transactionID, autoProcessUser),
        context: { isAutoProcess: true },
        overrideAccess: true,
        limit: 1,
        depth: 0,
      })

      const updateErrors = serializePayloadUpdateErrors((result as { errors?: unknown }).errors)
      if (updateErrors.length > 0) {
        console.error('[OrderProcessingService] Completed status update returned Payload errors', {
          orderId,
          transactionID,
          logContext,
          errors: updateErrors,
        })
        throw new Error(`Order completion update failed: ${formatPayloadUpdateErrorMessage(updateErrors)}`)
      }

      const updatedOrder = result.docs[0]

      if (!updatedOrder) {
        console.warn('[OrderProcessingService] Completed status update skipped', {
          orderId,
          transactionID,
          logContext,
        })
        return null
      }

      if (updatedOrder.status !== 'COMPLETED') {
        console.error('[OrderProcessingService] Completed status update did not persist COMPLETED', {
          orderId,
          transactionID,
          logContext,
          persistedStatus: updatedOrder.status,
        })
        throw new Error(`Order completion update persisted status ${updatedOrder.status}`)
      }

      console.log('[OrderProcessingService] Completed status update committed in transaction', {
        orderId,
        transactionID,
        logContext,
        persistedStatus: updatedOrder.status,
      })

      return updatedOrder
    } catch (error) {
      console.error('[OrderProcessingService] Completed status update failed', {
        orderId,
        transactionID,
        logContext,
        error,
      })
      throw error
    }
  }

  /**
   * Update product variant stock count and status based on remaining stocks
   *
   * @param payload - Payload CMS instance
   * @param productVariant - The product variant to update
   * @param transactionID - Current transaction ID
   */
  private async updateProductVariantStockStatus(
    payload: BasePayload,
    productVariant: ProductVariant,
    transactionID: string | number,
  ): Promise<void> {
    // Count remaining stocks for this product variant
    const remainingStocksCount = (
      await payload.count({
        collection: 'stocks',
        where: {
          and: [{ productVariant: { equals: productVariant.id } }, { order: { equals: null } }],
        },
        req: { transactionID },
      })
    ).totalDocs

    // Check if the product is going out of stock
    const isGoingOutOfStock = remainingStocksCount === 0 && productVariant.status !== 'STOPPED'

    // Update product variant max quantity and status
    const autoProcessUser = getAutoProcessUser()
    await payload.update({
      collection: 'product-variants',
      where: {
        and: [{ id: { equals: productVariant.id } }, { status: { not_equals: 'PRIVATE' } }],
      },
      data: {
        max: remainingStocksCount,
        status: remainingStocksCount === 0 ? 'STOPPED' : undefined,
      },
      user: autoProcessUser as any,
      req: getAutoProcessReq(transactionID, autoProcessUser),
      context: { isAutoProcess: true },
      overrideAccess: true,
    })

    // Send notification to admin channel if product is out of stock
    if (isGoingOutOfStock) {
      await sendProductOutOfStockNotification(productVariant)
    }
  }

  /**
   * Process an order using a specialized processor based on product type
   *
   * @param payload - Payload CMS instance
   * @param order - The order to process
   * @param productVariant - The product variant associated with the order
   * @param orderId - The ID of the order
   * @param transactionID - Current transaction ID
   * @returns ProcessResult indicating success or failure
   */
  private async processWithTypeProcessor(
    payload: BasePayload,
    order: Order,
    productVariant: ProductVariant,
    orderId: number,
    transactionID: string | number,
  ): Promise<InternalProcessResult> {
    // Extract and validate product type from metadata
    let type: string
    try {
      const { type: validatedType } = BaseMetadataSchema.parse(productVariant.metadata)
      type = validatedType
    } catch (_error) {
      return {
        success: false,
        message: 'Invalid metadata: missing or invalid type field',
      }
    }

    // Find the appropriate processor for this product type
    const processor = this.processors.get(type)
    if (!processor) {
      return {
        success: false,
        message: `No processor registered for product type: ${type}`,
      }
    }

    // Process the order using the specialized processor
    const processorResult = await processor.processOrder(order)

    // Update the order with processor result data if successful
    if (processorResult.success && processorResult.data) {
      const isCompletionUpdate = processorResult.data.status === 'COMPLETED'
      const autoProcessUser = getAutoProcessUser()
      const updateResult = await payload.update({
        collection: 'orders',
        where: isCompletionUpdate
          ? {
              and: [
                { id: { equals: typeof orderId === 'string' ? parseInt(orderId, 10) : orderId } },
                { status: { equals: 'IN_QUEUE' } },
              ],
            }
          : { id: { equals: typeof orderId === 'string' ? parseInt(orderId, 10) : orderId } },
        data: processorResult.data,
        user: autoProcessUser as any,
        req: getAutoProcessReq(transactionID, autoProcessUser),
        context: { isAutoProcess: true },
        overrideAccess: true,
        limit: 1,
        depth: 0,
      })
      const updateErrors = serializePayloadUpdateErrors(
        (updateResult as { errors?: unknown }).errors,
      )
      if (updateErrors.length > 0) {
        return {
          success: false,
          message: `Order update failed: ${formatPayloadUpdateErrorMessage(updateErrors)}`,
        }
      }

      const { docs } = updateResult
      const updatedOrder = docs[0]

      if (isCompletionUpdate && !updatedOrder) {
        return {
          success: false,
          message: AUTO_PROCESS_SKIPPED_MESSAGE,
        }
      }

      if (updatedOrder?.status === 'COMPLETED') {
        return {
          ...processorResult,
          completedOrder: updatedOrder,
        }
      }
    }

    return processorResult
  }
}

// Create a singleton instance of the order processing service
export const orderProcessingService = new OrderProcessingService()
