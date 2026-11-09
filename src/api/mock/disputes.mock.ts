// Khiếu nại, bản mock (cùng dạng disputes.api.ts, đúng BE e4614db). Giữ trong bộ nhớ tới khi tải lại trang: khiếu nại người mua
// gửi ở trang chi tiết đơn hiện ngay ở trang /support/disputes (cùng phiên). Kiểm tra như BE: chỉ đơn DELIVERED, trong 72 giờ
// kể từ lúc giao, mỗi đơn 1 lần, mô tả 5–2000 ký tự, tối đa 5 ảnh. Chấp thuận → có yêu cầu hoàn tiền (refundId).
import { DISPUTE_WINDOW_HOURS } from '@/constants/support'
import type {
  BuyerOrderDispute,
  CreateDisputeBody,
  CreatedDispute,
  DisputeQuery,
  OrderDispute,
  Paginated,
  Product,
  ResolveDisputeBody,
  ResolveDisputeResult,
} from '@/types'
import { ApiError } from '../client/errors'
import { getOrder } from './orders.mock'
import seedProducts from './seed/products.json'
import { paginate } from './query'
import { currentUser } from './session'
import { mockDelay } from './store'

const images = (seedProducts as Product[]).map((p) => new URL(p.imageUrl, location.origin).href)
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString()
const SHOP = { name: 'Highland Organics VN', status: 'ACTIVE' as const, logoUrl: images.at(0) ?? null }

let disputes: OrderDispute[] = [
  {
    id: 'dsp-001',
    orderId: 'sup-ord-006',
    orderNumber: 'ORD-731446-QJ5D',
    buyerId: 'usr-001',
    buyer: { fullName: 'Nguyễn Minh Anh', email: 'buyer@nexus.vn', phone: '0987654321', status: 'ACTIVE' },
    sellerId: 'usr-002',
    sellerShop: SHOP,
    order: { status: 'DELIVERED', total: 612000, currency: 'VND' },
    reasonCategory: 'DAMAGED',
    evidenceDescription: 'The ceramic vase arrived cracked along the base. The outer box was crushed on one corner.',
    evidenceImages: images.slice(0, 2),
    status: 'PENDING_STAFF_REVIEW',
    staffDecisionNote: null,
    resolvedBy: null,
    resolvedAt: null,
    createdAt: hoursAgo(6),
    updatedAt: hoursAgo(6),
  },
  {
    id: 'dsp-002',
    orderId: 'sup-ord-009',
    orderNumber: 'ORD-731569-PL3K',
    buyerId: 'usr-008',
    buyer: { fullName: 'Nexus Demo Buyer', email: 'buyer.demo@nexus.vn', phone: '0912345678', status: 'ACTIVE' },
    sellerId: 'usr-002',
    sellerShop: SHOP,
    order: { status: 'DELIVERED', total: 1245000, currency: 'VND' },
    reasonCategory: 'WRONG_ITEM',
    evidenceDescription: 'I ordered the black version but received a white one.',
    evidenceImages: images.slice(3, 4),
    status: 'PENDING_STAFF_REVIEW',
    staffDecisionNote: null,
    resolvedBy: null,
    resolvedAt: null,
    createdAt: hoursAgo(20),
    updatedAt: hoursAgo(20),
  },
  {
    id: 'dsp-003',
    orderId: 'sup-ord-012',
    orderNumber: 'ORD-731692-C8NS',
    buyerId: 'usr-006',
    buyer: { fullName: 'Đặng Thị Hạn Chế', email: 'restricted@nexus.vn', phone: '0909000111', status: 'ACTIVE' },
    sellerId: 'usr-002',
    sellerShop: SHOP,
    order: { status: 'COMPLETED', total: 890000, currency: 'VND' },
    reasonCategory: 'NOT_AS_DESCRIBED',
    evidenceDescription: 'The silk scarf feels like polyester, not silk as described.',
    evidenceImages: images.slice(5, 7),
    status: 'REJECTED_PAY_SELLER',
    staffDecisionNote: 'Seller provided the supplier certificate; the material matches the listing.',
    resolvedBy: 'usr-004',
    resolvedAt: hoursAgo(120),
    createdAt: hoursAgo(150),
    updatedAt: hoursAgo(120),
  },
]

const conflict = (errorCode: string, message: string) => new ApiError({ statusCode: 409, errorCode, message })

export async function createDispute(orderId: string, body: CreateDisputeBody): Promise<CreatedDispute> {
  await mockDelay()
  const user = await currentUser()
  const order = await getOrder(orderId)
  if (order.status !== 'DELIVERED') throw conflict('ORDER_STATUS_INVALID', 'Chỉ khiếu nại được đơn đã giao')
  if (disputes.some((d) => d.orderId === order.id)) throw conflict('DISPUTE_ALREADY_EXISTS', 'Đơn hàng này đã có hồ sơ khiếu nại đang được xử lý')
  const deliveredAt = order.history.findLast((h) => h.status === 'DELIVERED')?.changedAt ?? order.createdAt
  if (Date.now() - Date.parse(deliveredAt) > DISPUTE_WINDOW_HOURS * 3_600_000) throw conflict('DISPUTE_WINDOW_EXPIRED', 'Đã quá 72 giờ kể từ lúc giao hàng')
  const description = body.evidenceDescription.trim()
  const evidenceImages = body.evidenceImages ?? []
  if (description.length < 5 || description.length > 2000 || evidenceImages.length > 5) {
    throw new ApiError({ statusCode: 400, errorCode: 'VALIDATION_ERROR', message: 'Mô tả 5–2000 ký tự, tối đa 5 ảnh bằng chứng' })
  }
  const at = new Date().toISOString()
  const created: OrderDispute = {
    id: `dsp-${String(disputes.length + 1).padStart(3, '0')}`,
    orderId: order.id,
    orderNumber: order.orderCode,
    buyerId: user.id,
    buyer: { fullName: user.fullName, email: user.email, phone: user.phoneNumber || null, status: user.status },
    sellerId: order.sellerId,
    sellerShop: { ...SHOP, name: order.shopName ?? SHOP.name },
    order: { status: order.status, total: order.totalAmount, currency: order.currency ?? 'VND' },
    reasonCategory: body.reasonCategory,
    evidenceDescription: description,
    evidenceImages,
    status: 'PENDING_STAFF_REVIEW',
    staffDecisionNote: null,
    resolvedBy: null,
    resolvedAt: null,
    createdAt: at,
    updatedAt: at,
  }
  disputes = [created, ...disputes]
  const { buyer: _b, sellerShop: _s, order: _o, staffDecisionNote: _n, resolvedBy: _r, resolvedAt: _a, ...result } = created
  return structuredClone({ ...result, orderNumber: order.orderCode })
}

export async function getOrderDispute(orderId: string): Promise<BuyerOrderDispute | null> {
  await mockDelay()
  const order = await getOrder(orderId).catch(() => null)
  const dispute = disputes.find(
    (d) =>
      d.orderId === orderId ||
      d.orderNumber === orderId ||
      (order && (d.orderId === order.id || d.orderNumber === order.orderCode))
  )
  if (!dispute) return null
  return {
    id: dispute.id,
    orderId: dispute.orderId,
    orderNumber: dispute.orderNumber ?? order?.orderCode ?? '',
    status: dispute.status,
    reasonCategory: dispute.reasonCategory,
    evidenceDescription: dispute.evidenceDescription,
    evidenceImages: dispute.evidenceImages,
    staffDecisionNote: dispute.staffDecisionNote,
    resolvedAt: dispute.resolvedAt,
    createdAt: dispute.createdAt,
    updatedAt: dispute.updatedAt,
  }
}

export async function listDisputes({ page = 1, limit = 20, q, status, reasonCategory, buyerEmail }: DisputeQuery = {}): Promise<Paginated<OrderDispute>> {
  await mockDelay()
  const term = q?.trim().toLowerCase()
  const list = disputes
    .filter((d) => !status || d.status === status)
    .filter((d) => !reasonCategory || d.reasonCategory === reasonCategory)
    .filter((d) => !term || d.orderNumber?.toLowerCase().includes(term))
    .filter((d) => !buyerEmail || d.buyer?.email.toLowerCase() === buyerEmail.trim().toLowerCase())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return structuredClone(paginate(list, { page, limit }))
}

export async function resolveDispute(id: string, { decision, staffDecisionNote }: ResolveDisputeBody): Promise<ResolveDisputeResult> {
  await mockDelay()
  const dispute = disputes.find((d) => d.id === id)
  if (!dispute) throw new ApiError({ statusCode: 404, errorCode: 'DISPUTE_NOT_FOUND', message: 'Dispute was not found' })
  if (dispute.status !== 'PENDING_STAFF_REVIEW') throw conflict('DISPUTE_ALREADY_RESOLVED', 'Khiếu nại này đã được xử lý')
  const note = staffDecisionNote.trim()
  if (note.length < 5 || note.length > 2000) throw new ApiError({ statusCode: 400, errorCode: 'VALIDATION_ERROR', message: 'Ghi chú quyết định 5–2000 ký tự' })
  const at = new Date().toISOString()
  const next: OrderDispute = { ...dispute, status: decision, staffDecisionNote: note, resolvedBy: 'usr-004', resolvedAt: at, updatedAt: at }
  disputes = disputes.map((d) => (d.id === id ? next : d))
  return {
    id,
    orderId: dispute.orderId,
    orderNumber: dispute.orderNumber ?? '',
    status: decision,
    staffDecisionNote: note,
    resolvedBy: 'usr-004',
    resolvedAt: at,
    ...(decision === 'ACCEPTED_REFUND' ? { refundId: `ref-${id}`, refundStatus: 'REQUESTED' as const } : {}),
  }
}
