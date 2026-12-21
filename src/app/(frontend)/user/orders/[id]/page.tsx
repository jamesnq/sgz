import { Product, ProductVariant } from '@/payload-types'
import { getInstancePayload } from '@/utilities/getInstancePayload'
import { getServerSession } from '@/hooks/getServerSession'
import { pick } from '@/utilities/pick'
import { notFound } from 'next/navigation'
import PageClient from './page.client'

type Args = {
  params: Promise<{
    id?: string
  }>
}

export default async function Page({ params: paramsPromise }: Args) {
  const { id } = await paramsPromise
  const idNum = Number(id)
  if (isNaN(idNum)) {
    return notFound()
  }
  const payload = await getInstancePayload()
  const { user } = await getServerSession()
  if (!user) return notFound()

  // TODO optimize using drizzle
  const { docs } = await payload.find({
    collection: 'orders',
    depth: 3,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where: {
      id: {
        equals: idNum,
      },
      orderedBy: {
        equals: user.id,
      },
    },
    select: {
      id: true,
      status: true,
      createdAt: true,
      quantity: true,
      subTotal: true,
      totalDiscount: true,
      totalPrice: true,
      message: true,
      updatedAt: true,
      productVariant: true,
      formSubmission: true,
      deliveryContent: true,
    },
    req: {
      transactionID: undefined,
    },
  })

  if (!docs.length || !docs[0]) notFound()
  const order = docs[0]

  // Strictly sanitize nested relations to prevent leaking staff PII, other variants, or unpaid fixedStock
  const rawVariant = order.productVariant as ProductVariant
  if (rawVariant && typeof rawVariant === 'object') {
    const rawProduct = rawVariant.product as Product
    const sanitizedProduct =
      rawProduct && typeof rawProduct === 'object'
        ? (pick(rawProduct, ['slug', 'image']) as Product)
        : rawProduct

    const variantFields: (keyof ProductVariant)[] = ['id', 'product', 'name', 'image']
    if (order.status === 'COMPLETED') {
      variantFields.push('fixedStock')
    }

    const sanitizedVariant = pick(rawVariant, variantFields) as ProductVariant
    sanitizedVariant.product = sanitizedProduct
    order.productVariant = sanitizedVariant
  }

  if (order.formSubmission && typeof order.formSubmission === 'object') {
    const rawSub = order.formSubmission as Record<string, any>
    order.formSubmission = {
      id: rawSub.id,
      form: rawSub.form,
      submissionData: rawSub.submissionData,
      updatedAt: rawSub.updatedAt,
    } as any
  }

  return <PageClient order={order} />
}
