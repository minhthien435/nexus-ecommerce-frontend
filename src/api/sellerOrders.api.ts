// Seller Hub: đơn của shop (demo 05/11), đúng SellerOrderController của BE (main ef5ae53). Chỉ đơn của chính shop;
// đơn shop khác → 404. Chuyển sai trạng thái → 409 ORDER_STATUS_INVALID. Giữ đúng field BE trả; chỉ đổi tiền dạng chuỗi
// ("550000.00") sang number.
import type {
  ApiEnvelope,
  ConfirmOrderBody,
  GhnShipResult,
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

// Controller trả envelope chuẩn: data là mảng, meta ở ngoài { page, limit, total, totalPages }.
// Vẫn nhận kiểu { data: { data, meta } } (service trả thẳng) phòng khi controller đổi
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

// GET /commerce/seller/orders/:id (id phải là UUID): đơn của shop khác → 404 "Không tìm thấy đơn hàng yêu cầu"
export async function getOrder(id: string): Promise<SellerOrderDetail> {
  const { data } = await http.get<RawDetail>(ENDPOINTS.sellerOrders.detail(id))
  return toDetail(data)
}

// PATCH /commerce/seller/orders/:id/confirm { note? }: PAID → PROCESSING
export async function confirmOrder(id: string, body: ConfirmOrderBody = {}): Promise<SellerOrderStatusUpdate> {
  const { data } = await http.patch<SellerOrderStatusUpdate>(ENDPOINTS.sellerOrders.confirm(id), body)
  return data
}

// PATCH /commerce/seller/orders/:id/ship { trackingCode, carrierName, note? }: PROCESSING → SHIPPED (lưu mã vận đơn vào đơn)
export async function shipOrder(id: string, body: ShipOrderBody): Promise<SellerOrderStatusUpdate> {
  const { data } = await http.patch<SellerOrderStatusUpdate>(ENDPOINTS.sellerOrders.ship(id), body)
  return data
}

// POST /commerce/seller/orders/:id/ghn-ship (không body): BE tạo vận đơn GHN, lưu mã vào đơn, PROCESSING → SHIPPED.
// Trả kèm cước GHN, ngày giao dự kiến, link in phiếu
export async function ghnShip(id: string): Promise<GhnShipResult> {
  const { data } = await http.post<Omit<GhnShipResult, 'totalFee'> & { totalFee: Money }>(ENDPOINTS.sellerOrders.ghnShip(id))
  return { ...data, totalFee: Number(data.totalFee) }
}
