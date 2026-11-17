import { ROUTES } from '@/constants/routes'
import type { CoinSourceType, CoinTransaction, CoinWallet } from '@/types'

// Tên dễ hiểu cho từng loại biến động Coin (BE gửi mã CoinSourceType)
export const COIN_SOURCE_LABEL: Record<CoinSourceType, string> = {
  REGISTER_BONUS: 'Welcome bonus',
  ORDER_PAYMENT_REWARD: 'Reward for a paid order',
  AUCTION_PAYMENT_REWARD: 'Reward for a won auction',
  CHECKOUT_REDEEM: 'Used to pay for an order',
  CHECKOUT_REFUND: 'Returned from a cancelled order',
  REWARD_REVOKE: 'Reward taken back after a refund',
}

/** Loại BE mới mà FE chưa biết thì ghi chung chung */
export const coinSourceLabel = (sourceType: string) => COIN_SOURCE_LABEL[sourceType as CoinSourceType] ?? 'Coin balance updated'

/** 10000 → "10,000" */
export const formatCoins = (coins: number) => Math.trunc(coins).toLocaleString('en-US')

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
