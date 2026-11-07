// Khiếu nại, bản mock (cùng dạng disputes.api.ts). Giữ trong bộ nhớ tới khi tải lại trang: khiếu nại người mua gửi ở
// trang chi tiết đơn hiện ngay ở trang /support/disputes (cùng phiên). Kiểm tra như kế hoạch BE-12: chỉ đơn DELIVERED,
// trong 72 giờ kể từ lúc giao, mỗi đơn 1 lần.
import { DISPUTE_WINDOW_HOURS } from '@/constants/support'
import type { CreateDisputeBody, DisputeQuery, OrderDispute, Paginated, Product, ResolveDisputeBody } from '@/types'
import { ApiError } from '../client/errors'
import { getOrder } from './orders.mock'
import seedProducts from './seed/products.json'
import { paginate } from './query'
import { currentUser } from './session'
import { mockDelay } from './store'

const images = (seedProducts as Product[]).map((p) => new URL(p.imageUrl, location.origin).href)
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString()

let disputes: OrderDispute[] = [
  {
    id: 'dsp-001',
    orderId: 'sup-ord-006',
    orderNumber: 'ORD-731446-QJ5D',
    buyerId: 'usr-001',
    sellerId: 'usr-002',
    reasonCategory: 'DAMAGED',
    evidenceDescription: 'The ceramic vase arrived cracked along the base. The outer box was crushed on one corner.',
    evidenceImages: images.slice(0, 2),
    status: 'PENDING',
    staffDecisionNote: null,
    createdAt: hoursAgo(6),
  },
  {
    id: 'dsp-002',
    orderId: 'sup-ord-009',
    orderNumber: 'ORD-731569-PL3K',
    buyerId: 'usr-008',
    sellerId: 'usr-002',
    reasonCategory: 'WRONG_ITEM',
    evidenceDescription: 'I ordered the black version but received a white one.',
    evidenceImages: images.slice(3, 4),
    status: 'PENDING',
    staffDecisionNote: null,
    createdAt: hoursAgo(20),
  },
  {
    id: 'dsp-003',
    orderId: 'sup-ord-012',
    orderNumber: 'ORD-731692-C8NS',
    buyerId: 'usr-006',
    sellerId: 'usr-002',
    reasonCategory: 'NOT_AS_DESCRIBED',
    evidenceDescription: 'The silk scarf feels like polyester, not silk as described.',
    evidenceImages: images.slice(5, 7),
    status: 'REJECTED_PAY_SELLER',
    staffDecisionNote: 'Seller provided the supplier certificate; the material matches the listing.',
    createdAt: hoursAgo(150),
  },
]

const invalid = (message: string, errorCode = 'DISPUTE_NOT_ALLOWED') => new ApiError({ statusCode: 409, errorCode, message })

export async function createDispute(orderId: string, body: CreateDisputeBody): Promise<OrderDispute> {
  await mockDelay()
  const user = await currentUser()
  const order = await getOrder(orderId)
  if (order.status !== 'DELIVERED') throw invalid('Chỉ khiếu nại được đơn đã giao')
  const deliveredAt = order.history.findLast((h) => h.status === 'DELIVERED')?.changedAt ?? order.createdAt
  if (Date.now() - Date.parse(deliveredAt) > DISPUTE_WINDOW_HOURS * 3_600_000) throw invalid('Đã quá 72 giờ kể từ lúc giao hàng', 'DISPUTE_WINDOW_EXPIRED')
  if (disputes.some((d) => d.orderId === orderId)) throw invalid('Đơn này đã được khiếu nại', 'DISPUTE_ALREADY_EXISTS')
  const description = body.evidenceDescription.trim()
  if (description.length < 10 || description.length > 2000) {
    throw new ApiError({ statusCode: 400, errorCode: 'VALIDATION_ERROR', message: 'Mô tả từ 10 đến 2000 ký tự' })
  }
  const created: OrderDispute = {
    id: `dsp-${String(disputes.length + 1).padStart(3, '0')}`,
    orderId,
    orderNumber: order.orderCode,
    buyerId: user.id,
    sellerId: 'usr-002',
    reasonCategory: body.reasonCategory,
    evidenceDescription: description,
    evidenceImages: body.evidenceImages,
    status: 'PENDING',
    staffDecisionNote: null,
    createdAt: new Date().toISOString(),
  }
  disputes = [created, ...disputes]
  return structuredClone(created)
}

export async function listDisputes({ page = 1, limit = 20, status }: DisputeQuery = {}): Promise<Paginated<OrderDispute>> {
  await mockDelay()
  const list = disputes.filter((d) => !status || d.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return structuredClone(paginate(list, { page, limit }))
}

export async function resolveDispute(id: string, { decision, note }: ResolveDisputeBody): Promise<OrderDispute> {
  await mockDelay()
  const dispute = disputes.find((d) => d.id === id)
  if (!dispute) throw new ApiError({ statusCode: 404, errorCode: 'DISPUTE_NOT_FOUND', message: 'Dispute was not found' })
  if (dispute.status !== 'PENDING') throw invalid('Khiếu nại này đã được xử lý', 'DISPUTE_ALREADY_RESOLVED')
  const next: OrderDispute = { ...dispute, status: decision, staffDecisionNote: note.trim() }
  disputes = disputes.map((d) => (d.id === id ? next : d))
  return structuredClone(next)
}
