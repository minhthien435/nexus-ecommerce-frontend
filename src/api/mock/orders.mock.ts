// Đơn hàng mẫu (cùng dạng orders.api.ts) để làm giao diện khi BE chưa xong NEX-301.
// Giữ trong bộ nhớ: tải lại trang là về dữ liệu mẫu ban đầu. Không gắn với user (dùng được cả khi chạy real,
// xem withSampleFallback trong api/index.ts).
import type { CheckoutBody, CheckoutResult, Order, OrderQuery, OrderStatus, OrderStatusChange, Paginated, Product, CompleteOrderResult, RefundAccountBody, RefundAccountResult } from '@/types'
import { orderCoinLimit } from '@/utils/coin'
import { ApiError } from '../client/errors'
import { getMyCart } from './cart.mock'
import { redeemCoinsForOrder } from './coin.mock'
import seedProducts from './seed/products.json'
import { paginate } from './query'
import { allShops } from './shopData'
import { mockDelay } from './store'

const products = seedProducts as Product[]
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString()
const minutesFromNow = (m: number) => new Date(Date.now() + m * 60_000).toISOString()

const FLOW: OrderStatus[] = ['PENDING_PAYMENT', 'PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED']
const ADDRESS = { recipientName: 'Nguyễn Văn An', recipientPhone: '0901234567', fullAddress: '23 Võ Văn Hát, Phường Long Phước, Thành phố Thủ Đức, Thành phố Hồ Chí Minh' }

// Lịch sử từ lúc đặt tới trạng thái `status`, mỗi bước cách nhau tối đa `stepMinutes` (không vượt quá hiện tại)
function historyUntil(status: OrderStatus, placedMinutesAgo: number, stepMinutes: number): OrderStatusChange[] {
  let steps: OrderStatus[]
  if (status === 'CANCELLED') {
    steps = ['PENDING_PAYMENT', 'CANCELLED']
  } else if (status === 'REFUND_REQUESTED') {
    steps = [...FLOW, 'REFUND_REQUESTED']
  } else if (status === 'REFUNDED') {
    steps = [...FLOW, 'REFUND_REQUESTED', 'REFUNDED']
  } else if (status === 'COMPLETED') {
    steps = [...FLOW, 'COMPLETED']
  } else {
    steps = FLOW.slice(0, FLOW.indexOf(status) + 1)
  }
  const step = Math.min(stepMinutes, placedMinutesAgo / steps.length)
  return steps.map((s, i) => ({
    status: s,
    previousStatus: i === 0 ? null : steps[i - 1],
    // SHIPPED: đúng câu BE ghi khi seller giao (đơn vị + mã vận đơn nằm trong lý do)
    reason:
      s === 'CANCELLED'
        ? 'Payment window expired'
        : s === 'SHIPPED'
          ? 'Đơn vị vận chuyển: Giao Hàng Nhanh (GHN) | Mã vận đơn: GHN-VN-987654321'
          : s === 'REFUND_REQUESTED'
            ? 'Support accepted return request'
            : s === 'REFUNDED'
              ? 'Refund transferred to buyer'
              : null,
    changedAt: minutesAgo(placedMinutesAgo - i * step),
  }))
}

function makeOrder(n: number, status: OrderStatus, productIndexes: number[], placedMinutesAgo: number, stepMinutes = 60 * 24): Order {
  const items = productIndexes.map((pi, i) => {
    const p = products[pi % products.length]
    const quantity = i === 0 ? 1 : 2
    return { id: `oi-${n}-${i}`, skuId: `sku-${p.id}`, productName: p.name, variant: '', imageUrl: p.imageUrl, unitPrice: p.price, quantity, lineTotal: p.price * quantity, reviewId: null }
  })
  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0)
  const shippingFee = subtotal >= 500_000 ? 0 : 30_000
  const first = products[productIndexes[0] % products.length]
  const shop = allShops().find((s) => s.productSellerId === first.seller.id)
  const orderCode = `ORD-${String(482100 + n)}-${['KQZT', 'MBXA', 'PLRV', 'HDUE', 'WSCN', 'TJGY', 'FAOB', 'NXEL'][n % 8]}`
  const discountAmount = n === 2 ? 8_000 : 0
  const totalAmount = Math.max(0, subtotal + shippingFee - discountAmount)
  const refund =
    status === 'REFUND_REQUESTED'
      ? {
          refundCode: `RF-${orderCode.slice(4)}`,
          status: 'REQUESTED' as const,
          amount: totalAmount,
          currency: 'VND',
          buyerBankName: 'Vietcombank',
          buyerAccountNumber: '******4567',
          buyerAccountHolderName: 'NGUYEN VAN AN',
          bankReferenceCode: null,
          processedAt: null,
        }
      : status === 'REFUNDED'
        ? {
            refundCode: `RF-${orderCode.slice(4)}`,
            status: 'COMPLETED' as const,
            amount: totalAmount,
            currency: 'VND',
            buyerBankName: 'MB Bank',
            buyerAccountNumber: '******8899',
            buyerAccountHolderName: 'NGUYEN VAN AN',
            bankReferenceCode: `FT26314890${String(1000 + n)}`,
            processedAt: minutesAgo(Math.max(30, placedMinutesAgo - 180)),
          }
        : null
  return {
    id: `ord-${n}`,
    // Dạng mã đơn theo biên bản FE-BE 23/10: ORD-123456-ABCD
    orderCode,
    sellerId: first.seller.id,
    shopId: shop?.id ?? null,
    shopSlug: shop?.slug ?? null,
    shopName: first.seller.shopName,
    status,
    paymentMethod: n % 3 === 0 ? 'COD' : 'PAYOS',
    source: n === 1 ? 'AUCTION' : 'CART',
    auctionId: n === 1 ? 'auc-015' : null,
    items,
    itemsCount: items.reduce((sum, i) => sum + i.quantity, 0),
    subtotal,
    shippingFee,
    discountAmount,
    coinDiscountAmount: discountAmount,
    totalAmount,
    payableAmount: totalAmount,
    currency: 'VND',
    shippingAddress: ADDRESS,
    ...(status === 'SHIPPED' || status === 'DELIVERED' || status === 'COMPLETED' || status === 'REFUND_REQUESTED' || status === 'REFUNDED'
      ? { carrierName: 'Giao Hàng Nhanh (GHN)', trackingCode: `GHN-VN-${String(987654300 + n)}` }
      : { carrierName: null, trackingCode: null }),
    holdExpiresAt: status === 'PENDING_PAYMENT' ? minutesFromNow(12) : null,
    createdAt: minutesAgo(placedMinutesAgo),
    updatedAt: minutesAgo(Math.max(0, placedMinutesAgo - (FLOW.indexOf(status) >= 0 ? FLOW.indexOf(status) : 1) * stepMinutes)),
    history: historyUntil(status, placedMinutesAgo, stepMinutes),
    refund,
  }
}

function makeCancelledRefundedOrder(n: number, productIndexes: number[], placedMinutesAgo: number): Order {
  const o = makeOrder(n, 'REFUNDED', productIndexes, placedMinutesAgo)
  return {
    ...o,
    carrierName: null,
    trackingCode: null,
    history: [
      { status: 'PENDING_PAYMENT', previousStatus: null, reason: null, changedAt: minutesAgo(placedMinutesAgo) },
      { status: 'PAID', previousStatus: 'PENDING_PAYMENT', reason: 'Payment confirmed', changedAt: minutesAgo(placedMinutesAgo - 10) },
      { status: 'CANCELLED', previousStatus: 'PAID', reason: 'Shop out of stock, buyer agreed to cancel', changedAt: minutesAgo(placedMinutesAgo - 60) },
      { status: 'REFUNDED', previousStatus: 'CANCELLED', reason: 'Refund transferred to buyer', changedAt: minutesAgo(placedMinutesAgo - 120) },
    ],
  }
}

let orders: Order[] = [
  makeOrder(1, 'PENDING_PAYMENT', [0, 1], 3, 1),
  makeOrder(2, 'SHIPPED', [2], 60 * 30),
  makeOrder(3, 'PAID', [3, 4], 60 * 5, 10),
  makeOrder(4, 'DELIVERED', [5], 60 * 6),
  makeOrder(5, 'PROCESSING', [6, 7], 60 * 20, 60 * 8),
  makeOrder(6, 'CANCELLED', [8], 60 * 24 * 2, 15),
  makeOrder(7, 'DELIVERED', [9, 10], 60 * 24 * 12),
  makeOrder(8, 'REFUND_REQUESTED', [1], 60 * 24 * 3),
  makeOrder(9, 'REFUNDED', [3], 60 * 24 * 5),
  makeCancelledRefundedOrder(10, [4], 60 * 24 * 4),
  makeOrder(11, 'COMPLETED', [0, 2], 60 * 24 * 6),
]

/** Dành cho reviews.mock.ts: tìm món trong đơn mock theo orderItemId và gắn reviewId sau khi người mua đánh giá */
export function findMockOrderItemForReview(orderItemId: string) {
  for (const order of orders) {
    const item = order.items.find((line) => line.id === orderItemId)
    if (item) return { order, item }
  }
  return null
}

export function markMockOrderItemReviewed(orderItemId: string, reviewId: string) {
  orders = orders.map((order) =>
    order.items.some((line) => line.id === orderItemId)
      ? {
          ...order,
          items: order.items.map((line) => (line.id === orderItemId ? { ...line, reviewId } : line)),
        }
      : order,
  )
}

const notFound = () => new ApiError({ statusCode: 404, errorCode: 'NOT_FOUND', message: 'We could not find this order.' })

export async function listOrders({ page = 1, limit = 10, status }: OrderQuery = {}): Promise<Paginated<Order>> {
  await mockDelay()
  // Danh sách không kèm lịch sử (giống BE thường làm), mới nhất trước
  const list = orders
    .filter((o) => !status || o.status === status)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((o) => ({ ...o, history: [] }))
  return paginate(list, { page, limit })
}

// Giống BE: nhận id hoặc mã đơn
export async function getOrder(id: string): Promise<Order> {
  await mockDelay()
  const order = orders.find((o) => o.id === id || o.orderCode === id)
  if (!order) throw notFound()
  return order
}

// Giả lập webhook PayOS báo đã trả: đơn chờ thanh toán chuyển sang PAID (payments.mock.ts gọi)
export function markOrderPaid(id: string) {
  orders = orders.map((o) =>
    o.id === id && o.status === 'PENDING_PAYMENT'
      ? { ...o, status: 'PAID', holdExpiresAt: null, history: [...o.history, { status: 'PAID', previousStatus: 'PENDING_PAYMENT', reason: null, changedAt: new Date().toISOString() }] }
      : o,
  )
}

// Giống BE f54c8eb: chỉ đơn DELIVERED → COMPLETED (mock không kiểm tra khiếu nại: tránh import vòng với disputes.mock)
export async function completeOrder(id: string): Promise<CompleteOrderResult> {
  await mockDelay()
  const order = orders.find((o) => o.id === id)
  if (!order) throw notFound()
  if (order.status !== 'DELIVERED') {
    throw new ApiError({ statusCode: 409, errorCode: 'ORDER_STATUS_INVALID', message: `Only delivered orders can be completed (current: ${order.status})` })
  }
  const at = new Date().toISOString()
  const completed: Order = { ...order, status: 'COMPLETED', history: [...order.history, { status: 'COMPLETED', previousStatus: 'DELIVERED', reason: 'Buyer confirmed receipt', changedAt: at }] }
  orders = orders.map((o) => (o.id === id ? completed : o))
  return { orderId: id, orderNumber: order.orderCode, status: 'COMPLETED', updatedAt: at }
}

// Như BE: đơn phải có yêu cầu hoàn tiền (mock: đơn REFUND_REQUESTED, hoặc đã trả tiền rồi bị huỷ) chưa hoàn tất
export async function updateRefundAccount(id: string, body: RefundAccountBody): Promise<RefundAccountResult> {
  await mockDelay()
  const order = orders.find((o) => o.id === id)
  if (!order) throw notFound()
  const paidThenCancelled = order.status === 'CANCELLED' && order.history.some((h) => h.status === 'PAID')
  if (order.status === 'REFUNDED' || order.refund?.status === 'COMPLETED') {
    throw new ApiError({ statusCode: 409, errorCode: 'REFUND_ALREADY_COMPLETED', message: 'Refund has already been completed and cannot be updated' })
  }
  if (order.refund?.status === 'REJECTED') {
    throw new ApiError({ statusCode: 409, errorCode: 'REFUND_REJECTED', message: 'Refund request has been rejected' })
  }
  if (order.status !== 'REFUND_REQUESTED' && !paidThenCancelled && !order.refund) {
    throw new ApiError({ statusCode: 400, errorCode: 'REFUND_NOT_FOUND', message: 'No refund request for this order' })
  }
  const cleanBank = body.bankName.trim()
  const cleanAccount = body.accountNumber.trim()
  const cleanHolder = body.accountHolderName.trim().toUpperCase()
  const maskedAccount = `${'*'.repeat(Math.max(4, cleanAccount.length - 4))}${cleanAccount.slice(-4)}`
  const refundCode = order.refund?.refundCode ?? `RF-${order.orderCode.slice(4)}`
  const refundStatus = order.refund?.status ?? 'REQUESTED'
  const amount = order.refund?.amount ?? order.totalAmount
  const currency = order.refund?.currency ?? 'VND'

  orders = orders.map((o) =>
    o.id === id
      ? {
          ...o,
          refund: {
            refundCode,
            status: refundStatus,
            amount,
            currency,
            buyerBankName: cleanBank,
            buyerAccountNumber: maskedAccount,
            buyerAccountHolderName: cleanHolder,
            bankReferenceCode: o.refund?.bankReferenceCode ?? null,
            processedAt: o.refund?.processedAt ?? null,
          },
        }
      : o,
  )

  return {
    refundId: `ref-${order.id}`,
    orderId: order.id,
    refundCode,
    status: refundStatus,
    amount,
    currency,
    buyerBankName: cleanBank,
    buyerAccountNumber: cleanAccount,
    buyerAccountHolderName: cleanHolder,
    updatedAt: new Date().toISOString(),
  }
}

export async function cancelOrder(id: string): Promise<Order | null> {
  await mockDelay()
  const order = orders.find((o) => o.id === id)
  if (!order) throw notFound()
  if (order.status !== 'PENDING_PAYMENT') {
    throw new ApiError({ statusCode: 409, errorCode: 'ORDER_NOT_CANCELLABLE', message: 'Only orders waiting for payment can be cancelled.' })
  }
  const cancelled: Order = {
    ...order,
    status: 'CANCELLED',
    holdExpiresAt: null,
    history: [...order.history, { status: 'CANCELLED', previousStatus: order.status, reason: 'Cancelled by buyer', changedAt: new Date().toISOString() }],
  }
  orders = orders.map((o) => (o.id === id ? cancelled : o))
  return cancelled
}

/** Cập nhật tiền giảm từ Coin cho đơn mock sau khi tạo link PayOS đơn đấu giá */
export function applyMockOrderCoinDiscount(orderId: string, coinDiscountAmount: number): Order {
  let updated: Order | null = null
  orders = orders.map((o) => {
    if (o.id !== orderId) return o
    const nextTotal = Math.max(0, o.subtotal + o.shippingFee - coinDiscountAmount)
    updated = {
      ...o,
      discountAmount: coinDiscountAmount,
      coinDiscountAmount,
      totalAmount: nextTotal,
      payableAmount: nextTotal,
    }
    return updated
  })
  if (!updated) throw notFound()
  return updated
}

// Đặt hàng mẫu: mỗi món đã chọn thành 1 món trong 1 đơn chờ thanh toán (mock không có giỏ phía server).
// Response giống BE: đơn chỉ có itemsCount, không kèm danh sách món
export async function checkout(body: CheckoutBody): Promise<CheckoutResult> {
  await mockDelay()
  const useCoins = body.useCoins ?? 0
  if (useCoins > 0 && body.paymentMethod === 'COD') {
    throw new ApiError({ statusCode: 400, errorCode: 'BAD_REQUEST', message: 'Coin redemption requires PayOS' })
  }
  const cart = await getMyCart()
  const selectedIds = new Set(body.selectedCartItemIds)
  const selectedLines = cart.items.filter((item) => selectedIds.has(item.id ?? item.skuId) || selectedIds.has(item.skuId))
  const now = Date.now()
  const expectedByCart = new Map((body.expectedFlashDeals ?? []).map((item) => [item.cartItemId, item]))
  for (const item of selectedLines) {
    const deal = item.flashDeal
    const expectation = expectedByCart.get(item.id ?? item.skuId)
    if (expectation && (!deal || deal.itemId !== expectation.flashDealItemId)) {
      throw new ApiError({ statusCode: 409, errorCode: 'FLASH_DEAL_ENDED', message: 'Flash deal ended' })
    }
    if (!deal) continue
    if (expectation && deal.flashPrice.toFixed(2) !== expectation.expectedUnitPrice) {
      throw new ApiError({ statusCode: 409, errorCode: 'FLASH_DEAL_PRICE_CHANGED', message: 'Flash deal price changed' })
    }
    if (Date.parse(deal.endsAt) <= now) {
      throw new ApiError({ statusCode: 409, errorCode: 'FLASH_DEAL_ENDED', message: 'Flash deal ended' })
    }
    if (deal.remainingQuota <= 0 || item.quantity > deal.remainingQuota) {
      throw new ApiError({ statusCode: 409, errorCode: 'FLASH_DEAL_SOLD_OUT', message: 'Flash deal sold out' })
    }
    if (item.quantity > deal.maxPerBuyer) {
      throw new ApiError({ statusCode: 409, errorCode: 'FLASH_DEAL_LIMIT_EXCEEDED', message: 'Flash deal limit exceeded' })
    }
  }
  const n = orders.length + 1
  const lines = Math.max(1, body.selectedCartItemIds.length)
  const fallbackOrder = makeOrder(n, 'PENDING_PAYMENT', Array.from({ length: lines }, (_, i) => n + i), 0, 1)
  const cartSubtotal = selectedLines.reduce((sum, item) => sum + item.subtotal, 0)
  const subtotal = selectedLines.length > 0 ? cartSubtotal : fallbackOrder.subtotal
  const shippingFee = selectedLines.length > 0 ? (subtotal >= 500_000 ? 0 : 30_000) : fallbackOrder.shippingFee
  const baseOrder = {
    ...fallbackOrder,
    subtotal,
    shippingFee,
    totalAmount: subtotal + shippingFee,
    itemsCount: selectedLines.length > 0 ? selectedLines.reduce((sum, i) => sum + i.quantity, 0) : fallbackOrder.itemsCount,
    source: 'CART' as const,
    auctionId: null,
    paymentMethod: body.paymentMethod,
  }
  const maxAllowed = orderCoinLimit(baseOrder.subtotal, baseOrder.subtotal + baseOrder.shippingFee)
  if (useCoins > maxAllowed) {
    throw new ApiError({
      statusCode: 400,
      errorCode: 'COIN_DISCOUNT_LIMIT_EXCEEDED',
      message: 'The requested Coin discount exceeds the checkout limit',
    })
  }
  if (useCoins > 0) {
    await redeemCoinsForOrder(baseOrder.id, useCoins)
  }
  const payableAmount = Math.max(0, baseOrder.totalAmount - useCoins)
  const order: Order = {
    ...baseOrder,
    discountAmount: useCoins,
    coinDiscountAmount: useCoins,
    totalAmount: payableAmount,
    payableAmount,
  }
  orders = [order, ...orders]
  return {
    checkoutSessionId: `cs-${n}`,
    status: 'INITIATED',
    expiresAt: order.holdExpiresAt,
    paymentMethod: body.paymentMethod,
    totalAmount: order.totalAmount,
    coinDiscountAmount: useCoins,
    payableAmount: order.totalAmount,
    currency: 'VND',
    orders: [{ ...order, items: [], history: [] }],
  }
}
