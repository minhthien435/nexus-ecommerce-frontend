// Thanh toán qua PayOS (NEX-302, BE 8ffdc1f). FE chỉ xin link thanh toán rồi chuyển người dùng sang PayOS.
// PayOS báo kết quả cho BE qua webhook (FE không gọi); FE quay về thì hỏi BE trạng thái đơn. Không có key PayOS nào ở FE.
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

/** CreatePayosPaymentLinkDto của BE. Mỗi đơn 1 link: gọi lại khi link cũ còn hiệu lực thì BE trả lại link cũ */
export interface PayosLinkBody {
  orderId: string
  /** Tuỳ chọn (chỉ đơn AUCTION): số Coin dùng trước khi tạo link PayOS */
  useCoins?: number
  /** Tuỳ chọn, tối đa 100 ký tự: cùng key thì BE trả lại đúng lần tạo trước */
  idempotencyKey?: string
}

/** CreatePayosPaymentLinkResult của BE */
export interface PayosPaymentLink {
  paymentId: string
  orderId: string
  /** Mã số PayOS cấp cho lần trả này. PayOS gắn ?orderCode=… khi đưa người dùng quay về FE */
  orderCode: number
  paymentLinkId: string
  /** Trang thanh toán của PayOS (quét VietQR / chuyển khoản) */
  checkoutUrl: string
  /** Chuỗi VietQR (không phải ảnh) */
  qrCode: string
  amount: number
  payableAmount?: number
  coinDiscountAmount?: number
  currency: string
  status: string
}

// POST /commerce/payments/payos/create-link → checkoutUrl để chuyển người dùng sang PayOS
export async function createPayosLink(body: PayosLinkBody): Promise<PayosPaymentLink> {
  const { data } = await http.post<PayosPaymentLink>(ENDPOINTS.payments.payosLink, body)
  const amount = Number(data.amount)
  return {
    ...data,
    amount,
    payableAmount: Number(data.payableAmount ?? amount),
    coinDiscountAmount: Number(data.coinDiscountAmount ?? 0),
  }
}
