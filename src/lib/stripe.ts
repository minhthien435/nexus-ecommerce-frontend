import type { Stripe } from '@stripe/stripe-js'
// Bản /pure chỉ chèn script Stripe khi gọi loadStripe (vào trang thanh toán); import '@stripe/stripe-js' sẽ chèn ngay ở mọi trang
import { loadStripe } from '@stripe/stripe-js/pure'

const PUBLISHABLE_KEY =
  import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY ||
  'pk_test_51MzDemoKeyForNexusTesting0000000000000000000000000000000000000000000000000000000000000000000000'

let stripePromise: Promise<Stripe | null> | null = null

export function getStripePromise(): Promise<Stripe | null> {
  if (!stripePromise) {
    stripePromise = loadStripe(PUBLISHABLE_KEY)
  }
  return stripePromise
}

