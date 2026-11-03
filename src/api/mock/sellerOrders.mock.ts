// Đơn của shop, bản mock (cùng dạng sellerOrders.api.ts). Giữ trong bộ nhớ tới khi tải lại trang.
// 12 đơn mẫu đủ trạng thái; confirm / ship đổi trạng thái thật và ghi lịch sử, chuyển sai trạng thái thì lỗi 409 như BE.
import type {
  OrderStatus,
  Paginated,
  Product,
  SellerOrderAddress,
  SellerOrderDetail,
  SellerOrderItem,
  SellerOrderQuery,
  SellerOrderStatusUpdate,
  SellerOrderSummary,
  ShipOrderBody,
} from '@/types'
import { ApiError } from '../client/errors'
import seedAddresses from './seed/addresses.json'
import seedProducts from './seed/products.json'
import { paginate } from './query'
import { mockDelay } from './store'

const products = seedProducts as Product[]
const addresses = seedAddresses as (SellerOrderAddress & { id: string })[]
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString()

// Trạng thái trước đó của từng bước, để dựng lịch sử (đơn COD đi thẳng vào PROCESSING)
const STEPS: Record<string, { from: OrderStatus | null; reason: string }> = {
  // Đúng câu webhook PayOS của BE ghi; các mã còn lại BE chưa chốt (confirm / ship chưa làm)
  PAID: { from: 'PENDING_PAYMENT', reason: 'PayOS payment confirmed via webhook (1793584893952001)' },
  PROCESSING: { from: 'PAID', reason: 'CONFIRMED_BY_SELLER' },
  SHIPPED: { from: 'PROCESSING', reason: 'SHIPPED_BY_SELLER' },
  DELIVERED: { from: 'SHIPPED', reason: 'DELIVERED' },
}
const FLOW: OrderStatus[] = ['PENDING_PAYMENT', 'PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED']

const SAMPLES: { status: OrderStatus; lines: number; hours: number }[] = [
  { status: 'PAID', lines: 2, hours: 1 },
  { status: 'PAID', lines: 1, hours: 3 },
  { status: 'PAID', lines: 3, hours: 6 },
  { status: 'PROCESSING', lines: 1, hours: 20 },
  { status: 'PROCESSING', lines: 2, hours: 26 },
  { status: 'SHIPPED', lines: 1, hours: 48 },
  { status: 'SHIPPED', lines: 2, hours: 52 },
  { status: 'DELIVERED', lines: 1, hours: 120 },
  { status: 'DELIVERED', lines: 2, hours: 150 },
  { status: 'CANCELLED', lines: 1, hours: 30 },
  { status: 'PENDING_PAYMENT', lines: 1, hours: 0.1 },
  { status: 'PROCESSING', lines: 1, hours: 2 },
]

function makeOrder({ status, lines, hours }: (typeof SAMPLES)[number], n: number): SellerOrderDetail {
  const createdAt = hoursAgo(hours)
  const items = Array.from({ length: lines }, (_, i): SellerOrderItem => {
    const p = products[(n * 3 + i) % products.length]
    const quantity = 1 + ((n + i) % 2)
    return {
      id: `soi-${n}-${i}`,
      productId: p.id,
      skuId: `sku-${p.id}`,
      productNameSnapshot: p.name,
      skuAttributesSnapshot: i % 2 ? { Color: 'Black' } : { variant: 'Default' },
      unitPrice: p.price,
      quantity,
      discountAmount: 0,
      lineTotal: p.price * quantity,
      imageUrl: p.imageUrl || null,
    }
  })
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0)
  const { id: _id, ...address } = addresses[n % addresses.length]
  // Lịch sử: từ lúc đặt tới trạng thái hiện tại, mỗi bước cách nhau ít nhất 10 phút
  const target = status === 'CANCELLED' ? 1 : FLOW.indexOf(status)
  const history = FLOW.slice(1, target + 1).map((to, i) => ({
    fromStatus: STEPS[to].from,
    toStatus: to,
    reason: STEPS[to].reason,
    createdAt: hoursAgo(Math.max(0, hours - (i + 1) * 0.2)),
  }))
  if (status === 'CANCELLED') history.push({ fromStatus: 'PAID', toStatus: 'CANCELLED', reason: 'CANCELLED_BY_SELLER', createdAt: hoursAgo(hours - 1) })
  return {
    id: `sord-${String(n).padStart(3, '0')}`,
    orderCode: `ORD-${String(482100 + n * 17).slice(-6)}-${['KQZT', 'MBXA', 'PGS5', 'NRIC', 'ZWEF', 'N3SA'][n % 6]}`,
    status,
    subtotal,
    shippingFee: 0,
    discountAmount: 0,
    tax: 0,
    totalAmount: subtotal,
    currency: 'VND',
    shippingAddress: address,
    items,
    history,
    createdAt,
    updatedAt: history.at(-1)?.createdAt ?? createdAt,
  }
}

let orders: SellerOrderDetail[] = SAMPLES.map((sample, i) => makeOrder(sample, i + 1))

const notFound = () => new ApiError({ statusCode: 404, errorCode: 'NOT_FOUND', message: 'Không tìm thấy đơn hàng yêu cầu' })
const notAllowed = (from: OrderStatus, to: OrderStatus) =>
  new ApiError({ statusCode: 409, errorCode: 'ORDER_TRANSITION_NOT_ALLOWED', message: `Cannot move an order from ${from} to ${to}` })

const find = (id: string) => {
  const order = orders.find((o) => o.id === id)
  if (!order) throw notFound()
  return order
}

const toSummary = (o: SellerOrderDetail): SellerOrderSummary => ({
  id: o.id,
  orderCode: o.orderCode,
  status: o.status,
  subtotal: o.subtotal,
  shippingFee: o.shippingFee,
  totalAmount: o.totalAmount,
  currency: o.currency,
  buyerName: o.shippingAddress?.recipientName ?? null,
  buyerPhone: o.shippingAddress?.recipientPhone ?? null,
  itemCount: o.items.reduce((sum, item) => sum + item.quantity, 0),
  itemsSummary: o.items.map((item) => ({
    productName: item.productNameSnapshot,
    skuAttributes: item.skuAttributesSnapshot,
    unitPrice: item.unitPrice,
    quantity: item.quantity,
    imageUrl: item.imageUrl,
  })),
  createdAt: o.createdAt,
})

function move(id: string, from: OrderStatus, to: OrderStatus, reason: string) {
  const order = find(id)
  if (order.status !== from) throw notAllowed(order.status, to)
  const at = new Date().toISOString()
  const next = { ...order, status: to, updatedAt: at, history: [...order.history, { fromStatus: from, toStatus: to, reason, createdAt: at }] }
  orders = orders.map((o) => (o.id === id ? next : o))
  return next
}

export async function listOrders({ page = 1, limit = 10, status }: SellerOrderQuery = {}): Promise<Paginated<SellerOrderSummary>> {
  await mockDelay()
  const list = orders.filter((o) => !status || o.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return structuredClone(paginate(list.map(toSummary), { page, limit }))
}

export async function getOrder(id: string): Promise<SellerOrderDetail> {
  await mockDelay()
  return structuredClone(find(id))
}

export async function confirmOrder(id: string): Promise<SellerOrderStatusUpdate> {
  await mockDelay()
  const next = move(id, 'PAID', 'PROCESSING', 'CONFIRMED_BY_SELLER')
  return { orderId: next.id, status: next.status, updatedAt: next.updatedAt }
}

export async function shipOrder(id: string, { trackingCode, carrierName }: ShipOrderBody): Promise<SellerOrderStatusUpdate> {
  await mockDelay()
  if (!trackingCode.trim() || !carrierName.trim()) {
    throw new ApiError({ statusCode: 400, errorCode: 'VALIDATION_ERROR', message: 'Please enter the carrier and the tracking code.' })
  }
  const next = move(id, 'PROCESSING', 'SHIPPED', 'SHIPPED_BY_SELLER')
  return { orderId: next.id, status: next.status, updatedAt: next.updatedAt, trackingCode: trackingCode.trim(), carrierName: carrierName.trim() }
}
