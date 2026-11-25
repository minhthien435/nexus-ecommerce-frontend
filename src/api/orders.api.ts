// Đơn hàng gọi BE thật (Sprint 3.1: NEX-301.1, NEX-301.2). Mọi API cần đăng nhập (Bearer, http tự gắn).
// Dạng dữ liệu theo biên bản thống nhất FE-BE Sprint 3 (23/10): checkout trả checkoutSessionId + orders[] với
// orderNumber, total, paymentDeadlineAt, itemsCount. Chi tiết đơn / lịch sử chưa có mẫu: đoán theo bảng commerce.*,
// có Swagger (/api/docs) thì đối chiếu lại. Mọi chỗ đổi dữ liệu BE → FE nằm ở toOrder / toPage.
import type {
  ApiEnvelope,
  BuyerOrderRefund,
  CheckoutBody,
  CheckoutResult,
  Order,
  OrderItem,
  OrderQuery,
  OrderRefundStatus,
  OrderShippingAddress,
  OrderStatus,
  OrderStatusChange,
  Paginated,
  PaginationMeta,
  PaymentMethod, CompleteOrderResult, RefundAccountBody, RefundAccountResult } from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

type Money = number | string | null | undefined

interface RawOrderItem {
  id?: string
  skuId?: string
  productNameSnapshot?: string
  productName?: string
  skuAttributesSnapshot?: Record<string, string> | null
  imageUrl?: string | null
  unitPrice?: Money
  quantity?: number
  lineTotal?: Money
  reviewId?: string | null
}

// commerce.order_status_history: BE trả entity { fromStatus, toStatus, reason, createdAt }
interface RawStatusChange {
  toStatus?: OrderStatus
  fromStatus?: OrderStatus | null
  newStatus?: OrderStatus
  status?: OrderStatus
  previousStatus?: OrderStatus | null
  reason?: string | null
  createdAt?: string
  changedAt?: string
}

// orders.shipping_address_snapshot: chụp từ sổ địa chỉ lúc đặt, chỉ có mã tỉnh / quận / phường (không có tên)
interface RawAddress {
  recipientName?: string
  recipientPhone?: string
  fullAddress?: string
  addressLine?: string
  provinceCode?: string | null
  districtCode?: string | null
  wardCode?: string | null
  provinceName?: string | null
  wardName?: string | null
}

interface RawBuyerOrderRefund {
  refundCode?: string
  status: OrderRefundStatus
  amount?: Money
  currency?: string
  buyerBankName?: string | null
  buyerAccountNumber?: string | null
  buyerAccountHolderName?: string | null
  bankReferenceCode?: string | null
  processedAt?: string | null
}

interface RawOrder {
  id: string
  /** Biên bản 23/10: "ORD-123456-ABCD" */
  orderNumber?: string
  orderCode?: string
  sellerId?: string
  shopId?: string | null
  shopSlug?: string | null
  shopName?: string
  seller?: { shopId?: string | null; shopSlug?: string | null; shopName?: string } | null
  status: OrderStatus
  paymentMethod?: PaymentMethod | null
  source?: 'CART' | 'AUCTION'
  auctionId?: string | null
  items?: RawOrderItem[]
  itemsCount?: number
  subtotal?: Money
  shippingFee?: Money
  discountAmount?: Money
  coinDiscountAmount?: Money
  payableAmount?: Money
  /** Biên bản 23/10 dùng `total`; giữ totalAmount phòng khi chi tiết đơn đặt tên khác */
  total?: Money
  totalAmount?: Money
  currency?: string
  /** BE trả entity: địa chỉ nằm ở shippingAddressSnapshot (giữ shippingAddress phòng BE đổi tên) */
  shippingAddressSnapshot?: RawAddress | null
  shippingAddress?: RawAddress | null
  /** Chi tiết đơn kèm phiên checkout: cách thanh toán nằm ở đây, đơn không có cột riêng */
  checkoutSession?: { paymentMethod?: PaymentMethod | null } | null
  /** Cột mới của đơn (BE 8a53c4a), có sau khi seller giao */
  trackingCode?: string | null
  carrierName?: string | null
  /** Biên bản 23/10: hạn thanh toán (giữ hàng 15 phút) */
  paymentDeadlineAt?: string | null
  holdExpiresAt?: string | null
  createdAt?: string
  updatedAt?: string
  statusHistory?: RawStatusChange[]
  history?: RawStatusChange[]
  refund?: RawBuyerOrderRefund | null
}

const toNumber = (value: Money) => Number(value ?? 0)

// Biến thể "default" (sản phẩm chỉ có 1 SKU) thì không hiện
const variantOf = (attributes: Record<string, string> | null | undefined) =>
  Object.values(attributes ?? {})
    .filter((v) => v && v.trim().toLowerCase() !== 'default')
    .join(' / ')

function toOrderItem(raw: RawOrderItem): OrderItem {
  const unitPrice = toNumber(raw.unitPrice)
  const quantity = raw.quantity ?? 1
  return {
    id: raw.id ?? raw.skuId ?? '',
    skuId: raw.skuId ?? '',
    productName: raw.productNameSnapshot ?? raw.productName ?? 'Product',
    variant: variantOf(raw.skuAttributesSnapshot),
    imageUrl: raw.imageUrl ?? '',
    unitPrice,
    quantity,
    lineTotal: raw.lineTotal != null ? toNumber(raw.lineTotal) : unitPrice * quantity,
    reviewId: raw.reviewId ?? null,
  }
}

const toStatusChange = (raw: RawStatusChange): OrderStatusChange => ({
  status: (raw.toStatus ?? raw.newStatus ?? raw.status)!,
  previousStatus: raw.fromStatus ?? raw.previousStatus ?? null,
  reason: raw.reason ?? null,
  changedAt: raw.changedAt ?? raw.createdAt ?? '',
})

// fullAddress lúc này chỉ là số nhà / đường; trang chi tiết ghép thêm tên phường / quận / tỉnh từ các mã
const toAddress = (raw: RawAddress | null | undefined): OrderShippingAddress | null =>
  raw
    ? {
        recipientName: raw.recipientName ?? '',
        recipientPhone: raw.recipientPhone ?? '',
        fullAddress: raw.fullAddress ?? raw.addressLine ?? '',
        provinceCode: raw.provinceCode ?? null,
        districtCode: raw.districtCode ?? null,
        wardCode: raw.wardCode ?? null,
        provinceName: raw.provinceName ?? null,
        wardName: raw.wardName ?? null,
      }
    : null

const toBuyerRefund = (raw: RawBuyerOrderRefund): BuyerOrderRefund => ({
  refundCode: raw.refundCode ?? '',
  status: raw.status,
  amount: toNumber(raw.amount),
  currency: raw.currency ?? 'VND',
  buyerBankName: raw.buyerBankName ?? null,
  buyerAccountNumber: raw.buyerAccountNumber ?? null,
  buyerAccountHolderName: raw.buyerAccountHolderName ?? null,
  bankReferenceCode: raw.bankReferenceCode ?? null,
  processedAt: raw.processedAt ?? null,
})

export function toOrder(raw: RawOrder): Order {
  const items = (raw.items ?? []).map(toOrderItem)
  const subtotal = raw.subtotal != null ? toNumber(raw.subtotal) : items.reduce((sum, i) => sum + i.lineTotal, 0)
  const shippingFee = toNumber(raw.shippingFee)
  const discountAmount = toNumber(raw.discountAmount ?? raw.coinDiscountAmount)
  const total = raw.total ?? raw.totalAmount
  const totalAmount = total != null ? toNumber(total) : Math.max(0, subtotal + shippingFee - discountAmount)
  const payableAmount = raw.payableAmount != null ? toNumber(raw.payableAmount) : totalAmount
  return {
    id: raw.id,
    orderCode: raw.orderNumber ?? raw.orderCode ?? raw.id,
    sellerId: raw.sellerId ?? '',
    shopId: raw.shopId ?? raw.seller?.shopId ?? null,
    shopSlug: raw.shopSlug ?? raw.seller?.shopSlug ?? null,
    shopName: raw.shopName ?? raw.seller?.shopName ?? '',
    status: raw.status,
    paymentMethod: raw.paymentMethod ?? raw.checkoutSession?.paymentMethod ?? null,
    source: raw.source,
    auctionId: raw.auctionId ?? null,
    items,
    itemsCount: raw.itemsCount ?? items.reduce((sum, i) => sum + i.quantity, 0),
    subtotal,
    shippingFee,
    discountAmount,
    coinDiscountAmount: discountAmount,
    totalAmount,
    payableAmount,
    currency: raw.currency,
    shippingAddress: toAddress(raw.shippingAddressSnapshot ?? raw.shippingAddress),
    carrierName: raw.carrierName ?? null,
    trackingCode: raw.trackingCode ?? null,
    holdExpiresAt: raw.status === 'PENDING_PAYMENT' ? (raw.paymentDeadlineAt ?? raw.holdExpiresAt ?? null) : null,
    createdAt: raw.createdAt ?? '',
    updatedAt: raw.updatedAt ?? raw.createdAt ?? '',
    history: (raw.statusHistory ?? raw.history ?? []).map(toStatusChange),
    refund: raw.refund ? toBuyerRefund(raw.refund) : null,
  }
}

// Danh sách có thể theo envelope chuẩn (data = mảng, meta riêng) hoặc kiểu admin ({ items, page, total... } trong data)
type RawPage = RawOrder[] | { items: RawOrder[]; page: number; limit: number; total: number; totalPages: number }

function toPage({ data, meta }: ApiEnvelope<RawPage>, page: number, limit: number): Paginated<Order> {
  if (Array.isArray(data)) {
    const m = (meta ?? {}) as Partial<PaginationMeta>
    const totalPages = m.totalPages ?? 1
    const current = m.page ?? page
    return {
      items: data.map(toOrder),
      meta: { page: current, limit: m.limit ?? limit, totalItems: m.totalItems ?? data.length, totalPages, hasNextPage: current < totalPages, hasPrevPage: current > 1 },
    }
  }
  const totalPages = data.totalPages || 1
  return {
    items: data.items.map(toOrder),
    meta: { page: data.page, limit: data.limit, totalItems: data.total, totalPages, hasNextPage: data.page < totalPages, hasPrevPage: data.page > 1 },
  }
}

// GET /commerce/orders?page&limit&status
export async function listOrders({ page = 1, limit = 10, status }: OrderQuery = {}): Promise<Paginated<Order>> {
  const envelope = await http.get<RawPage>(ENDPOINTS.orders.list, { params: { page, limit, status } })
  return toPage(envelope, page, limit)
}

// GET /commerce/orders/:id (kèm lịch sử trạng thái)
export async function getOrder(id: string): Promise<Order> {
  const { data } = await http.get<RawOrder>(ENDPOINTS.orders.detail(id))
  return toOrder(data)
}

// PATCH /commerce/orders/:id/cancel: chỉ khi PENDING_PAYMENT. BE không trả đơn mới thì trả null, trang tự đổi trạng thái
// POST /commerce/orders/:id/complete (id UUID của đơn): đơn DELIVERED → COMPLETED. Đơn đang khiếu nại → 409 ORDER_HAS_DISPUTE
export async function completeOrder(id: string): Promise<CompleteOrderResult> {
  const { data } = await http.post<CompleteOrderResult>(ENDPOINTS.orders.complete(id))
  return data
}

// PATCH /commerce/orders/:id/refund-account (id UUID của đơn): người mua nhập / sửa tài khoản nhận hoàn tiền khi đơn
// có yêu cầu hoàn tiền đang REQUESTED / PROCESSING. Lỗi: 404 ORDER_NOT_FOUND, 400 REFUND_NOT_FOUND,
// 409 REFUND_ALREADY_COMPLETED / REFUND_REJECTED / REFUND_STATUS_INVALID
export async function updateRefundAccount(id: string, body: RefundAccountBody): Promise<RefundAccountResult> {
  const { data } = await http.patch<Omit<RefundAccountResult, 'amount'> & { amount: number | string }>(
    ENDPOINTS.orders.refundAccount(id),
    body,
  )
  return { ...data, amount: Number(data.amount) }
}

export async function cancelOrder(id: string): Promise<Order | null> {
  const { data } = await http.patch<RawOrder | null>(ENDPOINTS.orders.cancel(id))
  return data && typeof data === 'object' && 'status' in data ? toOrder(data) : null
}

interface RawCheckoutSession {
  checkoutSessionId: string
  status?: string
  expiresAt?: string | null
  paymentMethod?: PaymentMethod | null
  totalAmount?: Money
  coinDiscountAmount?: Money
  payableAmount?: Money
  currency?: string
  orders?: RawOrder[]
}

// POST /commerce/orders/checkout (FE-301 dùng). 1 checkout session (tổng tiền, hạn 15 phút) + mỗi shop 1 đơn.
// Đơn trong response chỉ có itemsCount, không kèm danh sách món.
export async function checkout(body: CheckoutBody): Promise<CheckoutResult> {
  const { data } = await http.post<RawCheckoutSession>(ENDPOINTS.orders.checkout, body)
  const orders = (data.orders ?? []).map(toOrder)
  const totalAmount = data.totalAmount != null ? toNumber(data.totalAmount) : orders.reduce((sum, o) => sum + o.totalAmount, 0)
  const coinDiscountAmount =
    data.coinDiscountAmount != null
      ? toNumber(data.coinDiscountAmount)
      : orders.reduce((sum, o) => sum + (o.discountAmount ?? 0), 0)
  const payableAmount = data.payableAmount != null ? toNumber(data.payableAmount) : totalAmount
  return {
    checkoutSessionId: data.checkoutSessionId,
    status: data.status ?? '',
    expiresAt: data.expiresAt ?? null,
    paymentMethod: data.paymentMethod ?? null,
    totalAmount,
    coinDiscountAmount,
    payableAmount,
    currency: data.currency,
    orders,
  }
}
