// Seller Hub: đơn của shop (demo 05/11, kế hoạch NEX-FAST). Danh sách / chi tiết theo code BE của Khoa
// (nhánh codex/nex-fast-02-seller-orders: getSellerOrders, getSellerOrderDetail). Confirm / ship theo hợp đồng kế hoạch,
// BE chưa làm (Hoàng). Giữ đúng field BE trả; chỉ đổi tiền dạng chuỗi ("550000.00") sang number.
import type {
  ApiEnvelope,
  Paginated,
  SellerOrderDetail,
  SellerOrderItem,
  SellerOrderLine,
  SellerOrderQuery,
  SellerOrderStatusUpdate,
  SellerOrderSummary,
  ShipOrderBody,
} from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

type Money = number | string

interface RawMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

type RawSummary = Omit<SellerOrderSummary, 'subtotal' | 'shippingFee' | 'totalAmount' | 'itemsSummary'> & {
  subtotal: Money
  shippingFee: Money
  totalAmount: Money
  itemsSummary: (Omit<SellerOrderLine, 'unitPrice'> & { unitPrice: Money })[]
}

type RawItem = Omit<SellerOrderItem, 'unitPrice' | 'discountAmount' | 'lineTotal'> & {
  unitPrice: Money
  discountAmount: Money
  lineTotal: Money
}

type RawDetail = Omit<SellerOrderDetail, 'subtotal' | 'shippingFee' | 'discountAmount' | 'tax' | 'totalAmount' | 'items'> & {
  subtotal: Money
  shippingFee: Money
  discountAmount: Money
  tax: Money
  totalAmount: Money
  items: RawItem[]
}

// Service BE trả { data: [...], meta } nên envelope thành { success, data: { data, meta } }. Nhận cả kiểu chuẩn
// (data là mảng, meta ở ngoài) phòng khi controller gỡ lớp đó
type RawList = RawSummary[] | { data: RawSummary[]; meta: RawMeta }

const toSummary = (raw: RawSummary): SellerOrderSummary => ({
  ...raw,
  subtotal: Number(raw.subtotal),
  shippingFee: Number(raw.shippingFee),
  totalAmount: Number(raw.totalAmount),
  itemsSummary: raw.itemsSummary.map((line) => ({ ...line, unitPrice: Number(line.unitPrice) })),
})

const toDetail = (raw: RawDetail): SellerOrderDetail => ({
  ...raw,
  subtotal: Number(raw.subtotal),
  shippingFee: Number(raw.shippingFee),
  discountAmount: Number(raw.discountAmount),
  tax: Number(raw.tax),
  totalAmount: Number(raw.totalAmount),
  items: raw.items.map((item) => ({
    ...item,
    unitPrice: Number(item.unitPrice),
    discountAmount: Number(item.discountAmount),
    lineTotal: Number(item.lineTotal),
  })),
})

const toMeta = ({ page, limit, total, totalPages }: RawMeta) => ({
  page,
  limit,
  totalItems: total,
  totalPages,
  hasNextPage: page < totalPages,
  hasPrevPage: page > 1,
})

// GET /commerce/seller/orders?page&limit&status: mới nhất trước, limit tối đa 100
export async function listOrders({ page = 1, limit = 10, status }: SellerOrderQuery = {}): Promise<Paginated<SellerOrderSummary>> {
  const envelope: ApiEnvelope<RawList> = await http.get(ENDPOINTS.sellerOrders.list, { params: { page, limit, status } })
  const { data } = envelope
  const rows = Array.isArray(data) ? data : data.data
  const meta = Array.isArray(data) ? (envelope.meta as unknown as RawMeta) : data.meta
  return { items: rows.map(toSummary), meta: toMeta(meta) }
}

// GET /commerce/seller/orders/:id: đơn của shop khác → 404 "Không tìm thấy đơn hàng yêu cầu"
export async function getOrder(id: string): Promise<SellerOrderDetail> {
  const { data } = await http.get<RawDetail>(ENDPOINTS.sellerOrders.detail(id))
  return toDetail(data)
}

// PATCH /commerce/seller/orders/:id/confirm: PAID → PROCESSING
export async function confirmOrder(id: string): Promise<SellerOrderStatusUpdate> {
  const { data } = await http.patch<SellerOrderStatusUpdate>(ENDPOINTS.sellerOrders.confirm(id))
  return data
}

// PATCH /commerce/seller/orders/:id/ship { trackingCode, carrierName }: PROCESSING → SHIPPED
export async function shipOrder(id: string, body: ShipOrderBody): Promise<SellerOrderStatusUpdate> {
  const { data } = await http.patch<SellerOrderStatusUpdate>(ENDPOINTS.sellerOrders.ship(id), body)
  return data
}
