// Thanh toán Stripe (Sprint 3.1: NEX-302, FE-305 dùng). Webhook do Stripe gọi thẳng BE, FE không gọi.
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

export interface StripeIntent {
  clientSecret: string
  /** Số tiền BE tính từ đơn (không tin số FE gửi) */
  amount: number
  currency: string
}

/**
 * BE (NEX-302) chỉ nhận { orderId }: mỗi đơn 1 PaymentIntent. Giỏ nhiều shop → nhiều đơn → trả từng đơn.
 * Gọi lại cho cùng đơn (F5 trang thanh toán) BE trả lại PaymentIntent cũ, không tạo thêm.
 */
export interface StripeIntentBody {
  orderId: string
}

interface RawStripeIntent {
  clientSecret: string
  amount: string | number
  currency: string
}

// POST /commerce/payments/stripe/create-intent → clientSecret để mount khung thẻ Stripe Elements
export async function createStripeIntent(body: StripeIntentBody): Promise<StripeIntent> {
  const { data } = await http.post<RawStripeIntent>(ENDPOINTS.payments.stripeIntent, body)
  return { clientSecret: data.clientSecret, amount: Number(data.amount), currency: data.currency }
}
