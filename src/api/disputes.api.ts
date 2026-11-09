// Khiếu nại trong 72 giờ sau khi giao (Duy, BE e4614db OrderDisputeController / SupportDisputeController).
// Người mua (BUYER) gửi; Support (STAFF / ADMIN, quyền DISPUTE.MANAGE) xem danh sách và phân xử.
// Giữ đúng field BE trả; chỉ đổi tổng tiền dạng chuỗi sang number.
import type {
  ApiEnvelope,
  BuyerOrderDispute,
  CreateDisputeBody,
  CreatedDispute,
  DisputeQuery,
  OrderDispute,
  Paginated,
  ResolveDisputeBody,
  ResolveDisputeResult,
} from '@/types'
import { isApiError } from './client/errors'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

type RawDispute = Omit<OrderDispute, 'order'> & { order: (Omit<NonNullable<OrderDispute['order']>, 'total'> & { total: number | string }) | null }

interface RawMeta {
  page: number
  limit: number
  totalItems: number
  totalPages: number
}

// POST /commerce/orders/:id/disputes (id hoặc mã đơn của chính người mua)
export async function createDispute(orderId: string, body: CreateDisputeBody): Promise<CreatedDispute> {
  const { data } = await http.post<CreatedDispute>(ENDPOINTS.disputes.create(orderId), body)
  return data
}

// GET /commerce/orders/:id/dispute (id hoặc mã đơn của chính người mua, BE 86aa09a)
// Chưa khiếu nại thì BE trả 404 DISPUTE_NOT_FOUND → trả về null
export async function getOrderDispute(orderId: string): Promise<BuyerOrderDispute | null> {
  try {
    const { data } = await http.get<BuyerOrderDispute>(ENDPOINTS.disputes.getByOrder(orderId))
    return data
  } catch (err) {
    if (isApiError(err) && (err.statusCode === 404 || err.errorCode === 'DISPUTE_NOT_FOUND')) {
      return null
    }
    throw err
  }
}

// GET /commerce/support/disputes?q&status&reasonCategory&buyerEmail&fromDate&toDate&page&limit: mới nhất trước
export async function listDisputes({ page = 1, limit = 20, q, status, reasonCategory, buyerEmail, fromDate, toDate }: DisputeQuery = {}): Promise<
  Paginated<OrderDispute>
> {
  const params = { page, limit, q: q?.trim() || undefined, status, reasonCategory, buyerEmail: buyerEmail?.trim() || undefined, fromDate, toDate }
  const envelope: ApiEnvelope<RawDispute[]> = await http.get(ENDPOINTS.disputes.list, { params })
  const meta = envelope.meta as unknown as RawMeta
  const pages = Math.max(1, meta.totalPages)
  return {
    items: envelope.data.map((d) => ({ ...d, order: d.order ? { ...d.order, total: Number(d.order.total) } : null })),
    meta: { page: meta.page, limit: meta.limit, totalItems: meta.totalItems, totalPages: pages, hasNextPage: meta.page < pages, hasPrevPage: meta.page > 1 },
  }
}

// PATCH /commerce/support/disputes/:id/resolve { decision, staffDecisionNote }
export async function resolveDispute(id: string, body: ResolveDisputeBody): Promise<ResolveDisputeResult> {
  const { data } = await http.patch<ResolveDisputeResult>(ENDPOINTS.disputes.resolve(id), body)
  return data
}
