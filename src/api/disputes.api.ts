// Khiếu nại trong 72 giờ sau khi giao (demo 09/11, Duy BE-11 / BE-12). BE CHƯA CÓ: đường dẫn theo kế hoạch, body và
// field trả về theo bảng commerce.order_disputes trong kế hoạch (+ orderNumber FE đề xuất). BE push thì sửa file này cho khớp.
import type { ApiEnvelope, CreateDisputeBody, DisputeQuery, OrderDispute, Paginated, ResolveDisputeBody } from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

// POST /commerce/orders/:id/disputes: người mua gửi khiếu nại (đơn DELIVERED của mình, trong 72 giờ)
export async function createDispute(orderId: string, body: CreateDisputeBody): Promise<OrderDispute> {
  const { data } = await http.post<OrderDispute>(ENDPOINTS.disputes.create(orderId), body)
  return data
}

// GET /commerce/support/disputes?status&page&limit: Support xem danh sách khiếu nại
export async function listDisputes({ page = 1, limit = 20, status }: DisputeQuery = {}): Promise<Paginated<OrderDispute>> {
  const envelope: ApiEnvelope<OrderDispute[]> = await http.get(ENDPOINTS.disputes.list, { params: { page, limit, status } })
  const meta = envelope.meta ?? { page, limit, totalItems: envelope.data.length, totalPages: 1, hasNextPage: false, hasPrevPage: page > 1 }
  return { items: envelope.data, meta }
}

// PATCH /commerce/support/disputes/:id/resolve { decision, note }: chấp thuận hoàn tiền hoặc bác bỏ (trả tiền cho shop)
export async function resolveDispute(id: string, body: ResolveDisputeBody): Promise<OrderDispute> {
  const { data } = await http.patch<OrderDispute>(ENDPOINTS.disputes.resolve(id), body)
  return data
}
