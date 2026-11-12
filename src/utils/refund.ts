import type { OrderRefund } from '@/types'

/** Người mua đã nhập đủ tài khoản nhận hoàn tiền chưa (PATCH /commerce/orders/:id/refund-account, BE 9dfb9e3) */
export const hasRefundPayee = (refund: OrderRefund) =>
  Boolean(refund.buyerBankName && refund.buyerAccountNumber && refund.buyerAccountHolderName)
