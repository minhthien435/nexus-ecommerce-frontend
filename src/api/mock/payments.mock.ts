// clientSecret giả để dựng giao diện FE-305. Không dùng được với Stripe thật: cần BE (NEX-302) tạo PaymentIntent.
import type { StripeIntent, StripeIntentBody } from '../payments.api'
import { mockDelay } from './store'

export async function createStripeIntent(body: StripeIntentBody): Promise<StripeIntent> {
  await mockDelay()
  return { clientSecret: `pi_mock_${body.orderId}_secret_mock`, amount: 0, currency: 'VND' }
}
