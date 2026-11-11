// Support Desk, bản mock (cùng dạng support.api.ts). Giữ trong bộ nhớ tới khi tải lại trang.
// 14 đơn của nhiều người mua / shop, đủ trạng thái; huỷ đơn đã trả tiền thì tự tạo yêu cầu hoàn tiền như BE.
// Lỗi giống BE: huỷ sai trạng thái → 409 CANNOT_CANCEL_ORDER_IN_STATUS, hoàn tiền sai bước → 409 REFUND_TRANSITION_NOT_ALLOWED.
import type {
  ConfirmRefundBody,
  MarkDeliveredBody,
  MarkDeliveredResult,
  OrderRefund,
  OrderRefundQuery,
  OrderRefundStatus,
  OrderStatus,
  Paginated,
  Product,
  RejectRefundBody,
  SellerOrderAddress,
  SupportCancelBody,
  SupportCancelResult,
  SupportOrderDetail,
  SupportOrderHistoryEntry,
  SupportOrderQuery,
  SupportOrderSummary,
  UserStatus,
} from '@/types'
import { ApiError } from '../client/errors'
import seedAddresses from './seed/addresses.json'
import seedProducts from './seed/products.json'
import seedUsers from './seed/users.json'
import { paginate } from './query'
import { allShops } from './shopData'
import { mockDelay } from './store'

const products = seedProducts as Product[]
const addresses = seedAddresses as (SellerOrderAddress & { id: string })[]
const buyers = (seedUsers as { id: string; email: string; fullName: string; phoneNumber: string; roles: string[]; status: string }[]).filter((u) =>
  u.roles.includes('BUYER'),
)
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString()
const SUPPORT_ID = 'usr-004'

// Các bước 1 đơn đi qua, để dựng lịch sử tới trạng thái hiện tại
const FLOW: OrderStatus[] = ['PENDING_PAYMENT', 'PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'COMPLETED']
const REASONS: Partial<Record<OrderStatus, string>> = {
  PAID: 'PayOS payment confirmed via webhook',
  PROCESSING: 'Người bán xác nhận đơn hàng',
  SHIPPED: 'Tạo vận đơn GHN thành công',
  DELIVERED: 'GHN: delivered',
  COMPLETED: 'Hết hạn khiếu nại, giải ngân cho shop',
}

const SAMPLES: { status: OrderStatus; hours: number; lines: number }[] = [
  { status: 'PAID', hours: 0.5, lines: 2 },
  { status: 'PROCESSING', hours: 3, lines: 1 },
  { status: 'PAID', hours: 5, lines: 1 },
  { status: 'SHIPPED', hours: 26, lines: 2 },
  { status: 'PENDING_PAYMENT', hours: 0.1, lines: 1 },
  { status: 'DELIVERED', hours: 40, lines: 1 },
  { status: 'PROCESSING', hours: 8, lines: 3 },
  // Đã trả tiền rồi bị Support huỷ: đơn CANCELLED + yêu cầu hoàn tiền REQUESTED
  { status: 'CANCELLED', hours: 30, lines: 1 },
  { status: 'DELIVERED', hours: 60, lines: 2 },
  { status: 'CANCELLED', hours: 50, lines: 1 },
  { status: 'REFUNDED', hours: 96, lines: 1 },
  { status: 'COMPLETED', hours: 200, lines: 2 },
  { status: 'PAYMENT_FAILED', hours: 12, lines: 1 },
  { status: 'SHIPPED', hours: 20, lines: 1 },
]

function historyOf(status: OrderStatus, hours: number): SupportOrderHistoryEntry[] {
  const at = (i: number) => hoursAgo(Math.max(0, hours - (i + 1) * 0.3))
  if (status === 'PAYMENT_FAILED') return [{ fromStatus: 'PENDING_PAYMENT', toStatus: 'PAYMENT_FAILED', reason: 'PayOS payment failed', changedBy: null, createdAt: at(0) }]
  // Đơn hết hạn giữ hàng (hours chẵn) / đơn đã trả tiền rồi bị Support huỷ (hours lẻ chục): BE giữ đơn ở CANCELLED khi
  // tạo yêu cầu hoàn tiền, chuyển khoản xong mới thành REFUNDED
  if (status === 'CANCELLED' && hours === 50) return [{ fromStatus: 'PENDING_PAYMENT', toStatus: 'CANCELLED', reason: 'PAYMENT_HOLD_EXPIRED', changedBy: null, createdAt: at(0) }]
  if (status === 'CANCELLED' || status === 'REFUNDED') {
    const steps: SupportOrderHistoryEntry[] = [
      { fromStatus: 'PENDING_PAYMENT', toStatus: 'PAID', reason: REASONS.PAID ?? null, changedBy: null, createdAt: at(0) },
      { fromStatus: 'PAID', toStatus: 'CANCELLED', reason: 'Shop hết hàng, khách đồng ý huỷ', changedBy: SUPPORT_ID, createdAt: at(1) },
    ]
    if (status === 'REFUNDED') steps.push({ fromStatus: 'CANCELLED', toStatus: 'REFUNDED', reason: 'REFUND_COMPLETED', changedBy: SUPPORT_ID, createdAt: at(2) })
    return steps
  }
  return FLOW.slice(1, FLOW.indexOf(status) + 1).map((to, i) => ({
    fromStatus: FLOW.at(FLOW.indexOf(to) - 1) ?? null,
    toStatus: to,
    reason: REASONS[to] ?? null,
    changedBy: null,
    createdAt: at(i),
  }))
}

function makeOrder({ status, hours, lines }: (typeof SAMPLES)[number], n: number): SupportOrderDetail {
  const shops = allShops()
  const shop = shops[n % shops.length]
  const buyer = buyers[n % buyers.length]
  const { id: _id, ...address } = addresses[n % addresses.length]
  const items = Array.from({ length: lines }, (_, i): SupportOrderDetail['items'][number] => {
    const p = products[(n * 5 + i) % products.length]
    const quantity = 1 + ((n + i) % 2)
    return {
      id: `spi-${n}-${i}`,
      productId: p.id,
      skuId: `sku-${p.id}`,
      productName: p.name,
      skuAttributes: i % 2 ? { Color: 'Black' } : { variant: 'Default' },
      unitPrice: p.price,
      quantity,
      discountAmount: 0,
      lineTotal: p.price * quantity,
    }
  })
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0)
  const shippingFee = 22000 + (n % 3) * 5000
  const total = subtotal + shippingFee
  const createdAt = hoursAgo(hours)
  const statusHistory = historyOf(status, hours)
  const paid = statusHistory.some((h) => h.toStatus === 'PAID')
  const shipped = statusHistory.some((h) => h.toStatus === 'SHIPPED')
  const paymentMethod = n % 5 === 0 ? 'COD' : 'PAYOS'
  return {
    id: `sup-ord-${String(n).padStart(3, '0')}`,
    orderNumber: `ORD-${String(731200 + n * 41).slice(-6)}-${['HXQ2', 'MZ7A', 'PL3K', 'TRV9', 'BWE4', 'C8NS', 'QJ5D'][n % 7]}`,
    buyerId: buyer.id,
    buyer: { fullName: buyer.fullName, email: buyer.email, phone: buyer.phoneNumber, status: buyer.status as UserStatus },
    sellerId: shop.sellerId,
    sellerShop: { name: shop.name, status: shop.status, logoUrl: shop.logoUrl },
    status,
    total,
    currency: 'VND',
    payment:
      paymentMethod === 'COD'
        ? null
        : { provider: 'PAYOS', status: paid ? 'SUCCEEDED' : status === 'PAYMENT_FAILED' ? 'FAILED' : 'PENDING', amount: total, currency: 'VND', updatedAt: statusHistory[0]?.createdAt ?? createdAt },
    trackingCode: shipped ? `GHN${String(8812300 + n * 97)}` : null,
    carrierName: shipped ? 'Giao Hàng Nhanh (GHN)' : null,
    recipientName: address.recipientName,
    recipientPhone: address.recipientPhone,
    createdAt,
    subtotal,
    discountAmount: 0,
    shippingFee,
    tax: 0,
    paymentMethod,
    shippingAddress: address,
    items,
    statusHistory,
    updatedAt: statusHistory.at(-1)?.createdAt ?? createdAt,
  }
}

let orders: SupportOrderDetail[] = SAMPLES.map((sample, i) => makeOrder(sample, i + 1))

const refundOf = (order: SupportOrderDetail, status: OrderRefundStatus, n: number): OrderRefund => ({
  id: `sup-ref-${String(n).padStart(3, '0')}`,
  orderId: order.id,
  paymentId: `pay-${order.id}`,
  refundCode: `RF-${order.orderNumber.slice(4)}`,
  amount: order.total,
  currency: 'VND',
  reason: order.statusHistory.find((h) => h.toStatus === 'CANCELLED')?.reason ?? 'Support cancelled the order',
  status,
  paymentCarrier: 'PAYOS',
  originalTransactionRef: `PAYOS-${1793584893952000 + n}`,
  bankReferenceCode: status === 'COMPLETED' ? `FT2611${String(4400 + n)}` : null,
  idempotencyKey: `refund-${order.id}`,
  requestedBy: SUPPORT_ID,
  processedBy: status === 'REQUESTED' ? null : SUPPORT_ID,
  processedAt: status === 'REQUESTED' ? null : order.updatedAt,
  notes: status === 'COMPLETED' ? 'Đã chuyển khoản Vietcombank' : null,
  // 2 yêu cầu mẫu đầu có sẵn tài khoản người mua; yêu cầu tạo khi huỷ đơn thì chờ người mua nhập (null)
  buyerBankName: n <= 2 ? 'Vietcombank' : null,
  buyerAccountNumber: n <= 2 ? `00710004${String(52_310 + n)}` : null,
  buyerAccountHolderName: n <= 2 ? 'NGUYEN MINH' : null,
  createdAt: order.statusHistory.find((h) => h.toStatus === 'CANCELLED')?.createdAt ?? order.updatedAt,
  updatedAt: order.updatedAt,
})

let refunds: OrderRefund[] = [
  refundOf(orders.find((o) => o.status === 'CANCELLED' && o.payment?.status === 'SUCCEEDED')!, 'REQUESTED', 1),
  refundOf(orders.find((o) => o.status === 'REFUNDED')!, 'COMPLETED', 2),
]

const cancellations = new Map<string, SupportCancelResult & { fingerprint: string }>()

const toSummary = ({ subtotal: _s, discountAmount: _d, shippingFee: _f, tax: _t, paymentMethod: _p, shippingAddress: _a, items: _i, statusHistory: _h, updatedAt: _u, ...summary }: SupportOrderDetail): SupportOrderSummary =>
  summary

const findOrder = (id: string) => {
  const order = orders.find((o) => o.id === id)
  if (!order) throw new ApiError({ statusCode: 404, errorCode: 'ORDER_NOT_FOUND', message: 'Order was not found' })
  return order
}

const findRefund = (id: string) => {
  const refund = refunds.find((r) => r.id === id)
  if (!refund) throw new ApiError({ statusCode: 404, errorCode: 'REFUND_NOT_FOUND', message: 'Refund was not found' })
  return refund
}

const moveOrder = (order: SupportOrderDetail, to: OrderStatus, reason: string) => {
  const at = new Date().toISOString()
  const next: SupportOrderDetail = {
    ...order,
    status: to,
    updatedAt: at,
    statusHistory: [...order.statusHistory, { fromStatus: order.status, toStatus: to, reason, changedBy: SUPPORT_ID, createdAt: at }],
  }
  orders = orders.map((o) => (o.id === order.id ? next : o))
  return next
}

const dayOf = (iso: string) => iso.slice(0, 10)

export async function listOrders({ page = 1, limit = 20, q, buyerEmail, status, fromDate, toDate }: SupportOrderQuery = {}): Promise<Paginated<SupportOrderSummary>> {
  await mockDelay()
  const term = q?.trim().toLowerCase()
  const email = buyerEmail?.trim().toLowerCase()
  const list = orders
    .filter((o) => !status || o.status === status)
    .filter((o) => !term || [o.orderNumber, o.recipientPhone, o.trackingCode].some((v) => v?.toLowerCase().includes(term)))
    .filter((o) => !email || o.buyer?.email.toLowerCase() === email)
    .filter((o) => !fromDate || dayOf(o.createdAt) >= fromDate.slice(0, 10))
    .filter((o) => !toDate || dayOf(o.createdAt) <= toDate.slice(0, 10))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return structuredClone(paginate(list.map(toSummary), { page, limit }))
}

export async function getOrder(id: string): Promise<SupportOrderDetail> {
  await mockDelay()
  return structuredClone(findOrder(id))
}

export async function cancelOrder(id: string, { reason, idempotencyKey }: SupportCancelBody): Promise<SupportCancelResult> {
  await mockDelay()
  const text = reason.trim()
  if (!text || text.length > 1000) throw new ApiError({ statusCode: 400, errorCode: 'VALIDATION_ERROR', message: 'reason must be 1-1000 characters' })
  const fingerprint = `${id}:${text}`
  const done = cancellations.get(idempotencyKey)
  if (done) {
    if (done.fingerprint !== fingerprint) throw new ApiError({ statusCode: 409, errorCode: 'IDEMPOTENCY_KEY_REUSED', message: 'Idempotency key was already used with another payload' })
    const { fingerprint: _f, ...result } = done
    return structuredClone(result)
  }
  const order = findOrder(id)
  const previousStatus = order.status
  if (!(['PENDING_PAYMENT', 'PAID', 'PROCESSING'] as OrderStatus[]).includes(previousStatus)) {
    throw new ApiError({ statusCode: 409, errorCode: 'CANNOT_CANCEL_ORDER_IN_STATUS', message: `Order cannot be cancelled in status ${previousStatus}` })
  }
  const next = moveOrder(order, 'CANCELLED', text)
  let refund: SupportCancelResult['refund'] = null
  // Giống BE: đơn PAID / PROCESSING có thanh toán thành công → tạo yêu cầu hoàn tiền toàn bộ (đơn vẫn CANCELLED; COD không có)
  if ((previousStatus === 'PAID' || previousStatus === 'PROCESSING') && next.payment?.status === 'SUCCEEDED') {
    const created = { ...refundOf(next, 'REQUESTED', refunds.length + 1), reason: text, createdAt: next.updatedAt }
    refunds = [created, ...refunds]
    refund = { id: created.id, status: created.status }
  }
  const result: SupportCancelResult = { orderId: id, status: 'CANCELLED', previousStatus, reason: text, idempotencyKey, refund, cancelledAt: next.updatedAt }
  cancellations.set(idempotencyKey, { ...result, fingerprint })
  return structuredClone(result)
}

// Giống BE f54c8eb: chỉ đơn SHIPPED, lý do 5–500 ký tự → DELIVERED
export async function markDelivered(id: string, { reason }: MarkDeliveredBody): Promise<MarkDeliveredResult> {
  await mockDelay()
  const text = reason.trim()
  if (text.length < 5 || text.length > 500) throw new ApiError({ statusCode: 400, errorCode: 'VALIDATION_ERROR', message: 'Lý do phải có 5–500 ký tự' })
  const order = findOrder(id)
  if (order.status !== 'SHIPPED') {
    throw new ApiError({ statusCode: 409, errorCode: 'ORDER_STATUS_INVALID', message: `Order cannot be marked delivered in status ${order.status}` })
  }
  const next = moveOrder(order, 'DELIVERED', text)
  return { orderId: next.id, orderNumber: next.orderNumber, status: 'DELIVERED', deliveredAt: next.updatedAt, updatedAt: next.updatedAt }
}

export async function listRefunds({ page = 1, limit = 20, status }: OrderRefundQuery = {}): Promise<Paginated<OrderRefund>> {
  await mockDelay()
  // Giống BE 977e509: mỗi dòng kèm mã đơn + tên người mua
  const list = refunds
    .filter((r) => !status || r.status === status)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((r) => {
      const order = orders.find((o) => o.id === r.orderId)
      const source: 'DISPUTE' | 'CANCELLATION' = order?.status === 'REFUND_REQUESTED' ? 'DISPUTE' : 'CANCELLATION'
      return { ...r, orderNumber: order?.orderNumber ?? null, buyerName: order?.buyer?.fullName ?? null, source, disputeId: null }
    })
  return structuredClone(paginate(list, { page, limit }))
}

const notAllowed = (from: OrderRefundStatus, to: OrderRefundStatus) =>
  new ApiError({ statusCode: 409, errorCode: 'REFUND_TRANSITION_NOT_ALLOWED', message: `Refund cannot transition from ${from} to ${to}` })

const saveRefund = (refund: OrderRefund, changes: Partial<OrderRefund>) => {
  const at = new Date().toISOString()
  const next = { ...refund, ...changes, processedBy: SUPPORT_ID, processedAt: at, updatedAt: at }
  refunds = refunds.map((r) => (r.id === refund.id ? next : r))
  return structuredClone(next)
}

export async function processRefund(id: string): Promise<OrderRefund> {
  await mockDelay()
  const refund = findRefund(id)
  if (refund.status !== 'REQUESTED') throw notAllowed(refund.status, 'PROCESSING')
  return saveRefund(refund, { status: 'PROCESSING' })
}

export async function confirmRefund(id: string, { bankReferenceCode, notes }: ConfirmRefundBody): Promise<OrderRefund> {
  await mockDelay()
  const refund = findRefund(id)
  if (refund.status !== 'REQUESTED' && refund.status !== 'PROCESSING') throw notAllowed(refund.status, 'COMPLETED')
  const code = bankReferenceCode.trim()
  if (refunds.some((r) => r.id !== id && r.bankReferenceCode === code)) {
    throw new ApiError({ statusCode: 409, errorCode: 'REFUND_BANK_REFERENCE_EXISTS', message: 'Bank reference code is already in use' })
  }
  const order = orders.find((o) => o.id === refund.orderId)
  if (order) moveOrder(order, 'REFUNDED', `REFUND_COMPLETED:${refund.id}`)
  return saveRefund(refund, { status: 'COMPLETED', bankReferenceCode: code, notes: notes?.trim() || null })
}

export async function rejectRefund(id: string, { reason }: RejectRefundBody): Promise<OrderRefund> {
  await mockDelay()
  const refund = findRefund(id)
  if (refund.status !== 'REQUESTED' && refund.status !== 'PROCESSING') throw notAllowed(refund.status, 'REJECTED')
  return saveRefund(refund, { status: 'REJECTED', notes: reason.trim() })
}
