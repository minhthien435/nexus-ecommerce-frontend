// clientSecret giả để FE-302 dựng giao diện. Không dùng được với Stripe thật: cần BE (NEX-302) tạo PaymentIntent.
import type { StripeIntent, StripeIntentBody } from '../payments.api'
import { mockDelay } from './store'

export async function createStripeIntent(body: StripeIntentBody): Promise<StripeIntent> {
  await mockDelay()
  const ref = 'checkoutSessionId' in body ? body.checkoutSessionId : body.orderId
  return { clientSecret: `pi_mock_${ref}_secret_mock` }
}
