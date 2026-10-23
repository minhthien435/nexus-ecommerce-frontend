// Thanh toán Stripe (Sprint 3.1: NEX-302, FE-302 dùng). Webhook do Stripe gọi thẳng BE, FE không gọi.
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

export interface StripeIntent {
  clientSecret: string
}

/**
 * Biên bản FE-BE 23/10: trả 1 lần cho cả checkout session (mọi đơn của mọi shop) bằng { checkoutSessionId };
 * trả riêng 1 đơn (đơn chờ thanh toán mở lại từ "Đơn hàng của tôi", đơn thắng đấu giá) bằng { orderId }.
 */
export type StripeIntentBody = { checkoutSessionId: string } | { orderId: string }

// POST /commerce/payments/stripe/create-intent → clientSecret để mount khung thẻ Stripe Elements
export async function createStripeIntent(body: StripeIntentBody): Promise<StripeIntent> {
  const { data } = await http.post<StripeIntent>(ENDPOINTS.payments.stripeIntent, body)
  return data
}
