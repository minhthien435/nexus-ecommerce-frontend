// Support Desk (demo 09/11, BE main 6bf3cf2, Khoa): tra cứu đơn toàn sàn, huỷ đơn, quy trình hoàn tiền.
// Role ADMIN / STAFF. Giữ đúng field BE trả; chỉ đổi tiền dạng chuỗi ("550000.00") sang number và meta về dạng chung.
import type {
  ApiEnvelope,
  ConfirmRefundBody,
  MarkDeliveredBody,
  MarkDeliveredResult,
  OrderRefund,
  OrderRefundQuery,
  Paginated,
  PaginationMeta,
  RejectRefundBody,
  SupportCancelBody,
  SupportCancelResult,
  SupportOrderDetail,
  SupportOrderQuery,
  SupportOrderSummary,
} from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

type Money = number | string

type RawSummary = Omit<SupportOrderSummary, 'total' | 'payment'> & {
  total: Money
  payment: (Omit<NonNullable<SupportOrderSummary['payment']>, 'amount'> & { amount: Money }) | null
}

type RawDetail = Omit<SupportOrderDetail, 'total' | 'payment' | 'subtotal' | 'discountAmount' | 'shippingFee' | 'tax' | 'items'> &
  RawSummary & {
    subtotal: Money
    discountAmount: Money
    shippingFee: Money
    tax: Money
    items: (Omit<SupportOrderDetail['items'][number], 'unitPrice' | 'discountAmount' | 'lineTotal'> & {
      unitPrice: Money
      discountAmount: Money
      lineTotal: Money
    })[]
  }

type RawRefund = Omit<OrderRefund, 'amount'> & { amount: Money }

/** Danh sách đơn / hoàn tiền: meta { page, limit, totalItems, totalPages } */
interface RawOrderMeta {
  page: number
  limit: number
  totalItems: number
  totalPages: number
}


const toMeta = (page: number, limit: number, totalItems: number, totalPages: number): PaginationMeta => {
  const pages = Math.max(1, totalPages)
  return { page, limit, totalItems, totalPages: pages, hasNextPage: page < pages, hasPrevPage: page > 1 }
}

const toSummary = (raw: RawSummary): SupportOrderSummary => ({
  ...raw,
  total: Number(raw.total),
  payment: raw.payment ? { ...raw.payment, amount: Number(raw.payment.amount) } : null,
})

const toDetail = (raw: RawDetail): SupportOrderDetail => ({
  ...raw,
  ...toSummary(raw),
  subtotal: Number(raw.subtotal),
  discountAmount: Number(raw.discountAmount),
  shippingFee: Number(raw.shippingFee),
  tax: Number(raw.tax),
  items: raw.items.map((item) => ({
    ...item,
    unitPrice: Number(item.unitPrice),
    discountAmount: Number(item.discountAmount),
    lineTotal: Number(item.lineTotal),
  })),
})

const toRefund = (raw: RawRefund): OrderRefund => ({ ...raw, amount: Number(raw.amount) })

// GET /commerce/support/orders: mới nhất trước, limit tối đa 100. Ô trống thì không gửi (BE kiểm tra độ dài)
export async function listOrders({ page = 1, limit = 20, q, buyerEmail, status, fromDate, toDate }: SupportOrderQuery = {}): Promise<
  Paginated<SupportOrderSummary>
> {
  const params = { page, limit, q: q?.trim() || undefined, buyerEmail: buyerEmail?.trim() || undefined, status, fromDate, toDate }
  const envelope: ApiEnvelope<RawSummary[]> = await http.get(ENDPOINTS.support.orders, { params })
  const meta = envelope.meta as unknown as RawOrderMeta
  return { items: envelope.data.map(toSummary), meta: toMeta(meta.page, meta.limit, meta.totalItems, meta.totalPages) }
}

// GET /commerce/support/orders/:id (UUID). Không có → 404 ORDER_NOT_FOUND
export async function getOrder(id: string): Promise<SupportOrderDetail> {
  const { data } = await http.get<RawDetail>(ENDPOINTS.support.order(id))
  return toDetail(data)
}

// POST /commerce/support/orders/:id/cancel { reason, idempotencyKey }: nhả hàng về kho, đơn đã trả tiền thì tạo yêu cầu hoàn tiền
export async function cancelOrder(id: string, body: SupportCancelBody): Promise<SupportCancelResult> {
  const { data } = await http.post<SupportCancelResult>(ENDPOINTS.support.cancelOrder(id), body)
  return data
}

// POST /commerce/support/orders/:id/mark-delivered { reason }: SHIPPED → DELIVERED, bắt đầu 72 giờ khiếu nại.
// Đơn không ở SHIPPED → 409 ORDER_STATUS_INVALID
export async function markDelivered(id: string, body: MarkDeliveredBody): Promise<MarkDeliveredResult> {
  const { data } = await http.post<MarkDeliveredResult>(ENDPOINTS.support.markDelivered(id), body)
  return data
}

// GET /commerce/support/refunds?status&page&limit: mới nhất trước, mỗi dòng kèm orderNumber + buyerName (BE 977e509)
export async function listRefunds({ page = 1, limit = 20, status }: OrderRefundQuery = {}): Promise<Paginated<OrderRefund>> {
  const envelope: ApiEnvelope<RawRefund[]> = await http.get(ENDPOINTS.support.refunds, { params: { page, limit, status } })
  const meta = envelope.meta as unknown as RawOrderMeta
  return { items: envelope.data.map(toRefund), meta: toMeta(meta.page, meta.limit, meta.totalItems, meta.totalPages) }
}

// POST /commerce/support/refunds/:id/process: REQUESTED → PROCESSING. Sai bước → 409 REFUND_TRANSITION_NOT_ALLOWED
export async function processRefund(id: string): Promise<OrderRefund> {
  const { data } = await http.post<RawRefund>(ENDPOINTS.support.processRefund(id))
  return toRefund(data)
}

// POST /commerce/support/refunds/:id/confirm-transferred: → COMPLETED, đơn thành REFUNDED
export async function confirmRefund(id: string, body: ConfirmRefundBody): Promise<OrderRefund> {
  const { data } = await http.post<RawRefund>(ENDPOINTS.support.confirmRefund(id), body)
  return toRefund(data)
}

// POST /commerce/support/refunds/:id/reject { reason }: → REJECTED (lý do lưu vào notes)
export async function rejectRefund(id: string, body: RejectRefundBody): Promise<OrderRefund> {
  const { data } = await http.post<RawRefund>(ENDPOINTS.support.rejectRefund(id), body)
  return toRefund(data)
}
