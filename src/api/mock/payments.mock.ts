// PayOS giả để chạy thử luồng FE-305 không cần BE. Trả 1 chuỗi VietQR mẫu để trang thanh toán vẽ mã QR; "ngân hàng xác nhận"
// sau 8 giây (giả webhook: đơn thành PAID). checkoutUrl = trang kết quả của FE kèm đúng tham số PayOS gắn khi quay về.
import { ROUTES } from '@/constants/routes'
import { orderCoinLimit } from '@/utils/coin'
import { ApiError } from '../client/errors'
import type { PayosLinkBody, PayosPaymentLink } from '../payments.api'
import { redeemCoinsForOrder } from './coin.mock'
import { applyMockOrderCoinDiscount, getOrder, markOrderPaid } from './orders.mock'
import { mockDelay } from './store'

const BANK_CONFIRM_MS = 8000
// Mỗi đơn 1 link, giống BE: gọi lại thì trả link cũ, không hẹn "xác nhận" thêm lần nữa
const links = new Map<string, PayosPaymentLink>()

export async function createPayosLink(body: PayosLinkBody): Promise<PayosPaymentLink> {
  await mockDelay()
  let order = await getOrder(body.orderId)
  const existing = links.get(order.id)
  if (existing) {
    if (body.useCoins !== undefined && body.useCoins !== (order.discountAmount ?? 0)) {
      throw new ApiError({
        statusCode: 409,
        errorCode: 'COIN_SELECTION_LOCKED',
        message: 'The Coin selection is locked after creating the PayOS link',
      })
    }
    return existing
  }

  if (body.useCoins !== undefined) {
    if (order.source && order.source !== 'AUCTION') {
      throw new ApiError({
        statusCode: 400,
        errorCode: 'BAD_REQUEST',
        message: 'For cart orders, select Coin at checkout',
      })
    }
    const maxAllowed = orderCoinLimit(order.subtotal, order.subtotal + order.shippingFee)
    if (body.useCoins < 0 || body.useCoins > maxAllowed) {
      throw new ApiError({
        statusCode: 400,
        errorCode: 'COIN_DISCOUNT_LIMIT_EXCEEDED',
        message: 'The requested Coin discount exceeds the order limit',
      })
    }
    if (body.useCoins > 0) {
      await redeemCoinsForOrder(order.id, body.useCoins)
      order = applyMockOrderCoinDiscount(order.id, body.useCoins)
    }
  }

  const orderCode = Date.now() % 1_000_000_000
  const query = new URLSearchParams({ code: '00', id: `mock-${orderCode}`, cancel: 'false', status: 'PAID', orderCode: String(orderCode) })
  const link: PayosPaymentLink = {
    paymentId: `pay-${orderCode}`,
    orderId: order.id,
    orderCode,
    paymentLinkId: `mock-${orderCode}`,
    checkoutUrl: `${window.location.origin}${ROUTES.checkoutPaymentResult}?${query}`,
    // Chuỗi VietQR mẫu (không chuyển được tiền thật)
    qrCode: `00020101021238570010A000000727012700069704220113NEXUSMOCK${orderCode}0208QRIBFTTA53037045404${order.totalAmount}5802VN62150811${order.orderCode}6304ABCD`,
    amount: order.totalAmount,
    payableAmount: order.totalAmount,
    coinDiscountAmount: order.discountAmount ?? 0,
    currency: 'VND',
    status: 'PENDING',
  }
  links.set(order.id, link)
  setTimeout(() => markOrderPaid(order.id), BANK_CONFIRM_MS)
  return link
}
