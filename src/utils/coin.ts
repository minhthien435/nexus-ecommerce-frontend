import { ROUTES } from '@/constants/routes'
import i18n from '@/i18n'
import { currentIntlLocale } from '@/utils/format'
import type { CoinSourceType, CoinTransaction, CoinWallet } from '@/types'

// Tên dễ hiểu cho từng loại biến động Coin (BE gửi mã CoinSourceType): account.json → coins.sources
export const COIN_SOURCES: readonly CoinSourceType[] = [
  'REGISTER_BONUS',
  'ORDER_PAYMENT_REWARD',
  'AUCTION_PAYMENT_REWARD',
  'CHECKOUT_REDEEM',
  'CHECKOUT_REFUND',
  'REWARD_REVOKE',
]

/** Loại BE mới mà FE chưa biết thì ghi chung chung */
export const coinSourceLabel = (sourceType: string) =>
  i18n.t(`coins.sources.${(COIN_SOURCES as readonly string[]).includes(sourceType) ? (sourceType as CoinSourceType) : 'unknown'}`, { ns: 'account' })

/** 10000 → "10,000" (en) / "10.000" (vi) */
export const formatCoins = (coins: number) => Math.trunc(coins).toLocaleString(currentIntlLocale())

/** +12,990 / −8,000 (dấu trừ thật để đọc rõ) */
export const formatCoinDelta = (delta: number) =>
  delta > 0 ? `+${formatCoins(delta)}` : delta < 0 ? `−${formatCoins(-delta)}` : '0'

/** Coin chào mừng còn khóa: có trong số dư nhưng chưa dùng được (mở khi đơn đầu tiên được thanh toán) */
export const lockedCoins = (wallet: Pick<CoinWallet, 'balance' | 'availableBalance'>) =>
  Math.max(0, wallet.balance - wallet.availableBalance)

/** Trang đơn hàng của 1 dòng lịch sử; Coin chào mừng không gắn với đơn nào thì null */
export const coinTransactionOrderPath = (tx: Pick<CoinTransaction, 'sourceType' | 'referenceId'>) =>
  tx.sourceType === 'REGISTER_BONUS' || !tx.referenceId ? null : ROUTES.account.order(tx.referenceId)

/** Tổng số trang của lịch sử Coin (BE trả total, không trả totalPages) */
export const coinTotalPages = (total: number, limit: number) => (limit > 0 ? Math.ceil(total / limit) : 0)

export const DEFAULT_COIN_POLICY = {
  vndPerCoin: 1,
  maxDiscountPercent: 30,
  minCashPayableVnd: 10_000,
} as const

export interface CoinPolicy {
  vndPerCoin?: number
  maxDiscountPercent?: number
  minCashPayableVnd?: number
}

function resolveCoinPolicy(policy?: CoinPolicy) {
  const vndPerCoin =
    policy?.vndPerCoin != null && Number.isFinite(policy.vndPerCoin) && policy.vndPerCoin > 0
      ? Math.floor(policy.vndPerCoin)
      : DEFAULT_COIN_POLICY.vndPerCoin
  const maxDiscountPercent =
    policy?.maxDiscountPercent != null && Number.isFinite(policy.maxDiscountPercent) && policy.maxDiscountPercent >= 0
      ? policy.maxDiscountPercent
      : DEFAULT_COIN_POLICY.maxDiscountPercent
  const minCashPayableVnd =
    policy?.minCashPayableVnd != null && Number.isFinite(policy.minCashPayableVnd) && policy.minCashPayableVnd >= 0
      ? Math.floor(policy.minCashPayableVnd)
      : DEFAULT_COIN_POLICY.minCashPayableVnd
  return { vndPerCoin, maxDiscountPercent, minCashPayableVnd }
}

/**
 * Số Coin tối đa được giảm cho 1 đơn (khớp `coinLimit` ở BE):
 * - Tối đa 30% tiền hàng (`subtotal`)
 * - Phần thanh toán qua PayOS còn lại tối thiểu 10.000₫ (`total - minCashPayableVnd`)
 */
export function orderCoinLimit(subtotal: number, total: number, policy: CoinPolicy = DEFAULT_COIN_POLICY): number {
  const { vndPerCoin, maxDiscountPercent, minCashPayableVnd } = resolveCoinPolicy(policy)
  const safeSubtotal = Number.isFinite(subtotal) ? Math.max(0, Math.floor(subtotal)) : 0
  const safeTotal = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0
  const percentCapVnd = Math.floor((safeSubtotal * maxDiscountPercent) / 100)
  const cashCapVnd = safeTotal - minCashPayableVnd
  const capVnd = Math.min(percentCapVnd, cashCapVnd)
  return capVnd > 0 ? Math.floor(capVnd / vndPerCoin) : 0
}

/** Số Coin tối đa có thể dùng dựa theo giới hạn đơn và `availableBalance` (không dùng `balance`). */
export function maxRedeemableCoins({
  subtotal,
  total,
  availableBalance,
  policy,
}: {
  subtotal: number
  total: number
  availableBalance: number
  policy?: CoinPolicy
}): number {
  const safeAvailable = Number.isFinite(availableBalance) ? Math.max(0, Math.floor(availableBalance)) : 0
  return Math.min(safeAvailable, orderCoinLimit(subtotal, total, policy))
}

/** Ép số Coin người dùng nhập vào khoảng hợp lệ `0..maxCoins` (số nguyên). */
export function clampRedeemCoins(requestedCoins: number, maxCoins: number): number {
  if (!Number.isFinite(requestedCoins) || requestedCoins <= 0 || !Number.isFinite(maxCoins) || maxCoins <= 0) {
    return 0
  }
  return Math.min(Math.floor(requestedCoins), Math.floor(maxCoins))
}

/** Tính đầy đủ số Coin tối đa, số Coin áp dụng, tiền giảm và tiền cần trả qua PayOS. */
export function applyCoinDiscount({
  subtotal,
  shippingFee = 0,
  total,
  requestedCoins,
  availableBalance,
  policy,
}: {
  subtotal: number
  shippingFee?: number
  total?: number
  requestedCoins: number
  availableBalance: number
  policy?: CoinPolicy
}): {
  maxCoins: number
  useCoins: number
  coinDiscountAmount: number
  payableAmount: number
} {
  const { vndPerCoin } = resolveCoinPolicy(policy)
  const safeSubtotal = Number.isFinite(subtotal) ? Math.max(0, Math.floor(subtotal)) : 0
  const safeShipping = Number.isFinite(shippingFee) ? Math.max(0, Math.floor(shippingFee)) : 0
  const resolvedTotal = total != null && Number.isFinite(total) ? Math.max(0, Math.floor(total)) : safeSubtotal + safeShipping
  const maxCoins = maxRedeemableCoins({ subtotal: safeSubtotal, total: resolvedTotal, availableBalance, policy })
  const useCoins = clampRedeemCoins(requestedCoins, maxCoins)
  const coinDiscountAmount = useCoins * vndPerCoin
  const payableAmount = Math.max(0, resolvedTotal - coinDiscountAmount)
  return { maxCoins, useCoins, coinDiscountAmount, payableAmount }
}
