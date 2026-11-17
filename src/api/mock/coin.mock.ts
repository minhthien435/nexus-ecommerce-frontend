// Ví Coin, bản mock (cùng dạng coin.api.ts). Người mua mẫu (có đơn đã thanh toán) đã mở khóa Coin chào mừng và có
// vài dòng lịch sử; tài khoản khác chỉ có 10.000 Coin chào mừng còn khóa, giống tài khoản mới đăng ký ở BE.
import type { CoinTransaction, CoinTransactionPage, CoinTransactionQuery, CoinWallet } from '@/types'
import { ApiError } from '../client/errors'
import { currentUser } from './session'
import { mockDelay } from './store'

// Như COIN_POLICY của BE
const POLICY = { vndPerCoin: 1, maxDiscountPercent: 30, minCashPayableVnd: 10_000 }
const WELCOME_BONUS = 10_000
const BUYER_WITH_ORDERS = 'usr-001'

type Entry = Pick<CoinTransaction, 'amountDelta' | 'sourceType' | 'referenceId' | 'description'> & { daysAgo: number }

// Cũ → mới. Thưởng 1% số tiền thật đã trả (đơn 1.299.000₫ → 12.990 Coin)
const BUYER_HISTORY: Entry[] = [
  { sourceType: 'REGISTER_BONUS', amountDelta: WELCOME_BONUS, referenceId: BUYER_WITH_ORDERS, description: null, daysAgo: 40 },
  { sourceType: 'ORDER_PAYMENT_REWARD', amountDelta: 12_990, referenceId: 'ord-3', description: null, daysAgo: 30 },
  { sourceType: 'CHECKOUT_REDEEM', amountDelta: -8_000, referenceId: 'ord-2', description: null, daysAgo: 12 },
  { sourceType: 'ORDER_PAYMENT_REWARD', amountDelta: 4_590, referenceId: 'ord-2', description: null, daysAgo: 12 },
  { sourceType: 'CHECKOUT_REDEEM', amountDelta: -5_000, referenceId: 'ord-7', description: null, daysAgo: 3 },
  { sourceType: 'CHECKOUT_REFUND', amountDelta: 5_000, referenceId: 'ord-7', description: null, daysAgo: 2 },
  { sourceType: 'AUCTION_PAYMENT_REWARD', amountDelta: 18_500, referenceId: 'ord-1', description: null, daysAgo: 1 },
]

const store = new Map<string, { transactions: CoinTransaction[]; lockedBonus: number }>()

function build(userId: string) {
  const unlocked = userId === BUYER_WITH_ORDERS
  const history: Entry[] = unlocked
    ? BUYER_HISTORY
    : [{ sourceType: 'REGISTER_BONUS', amountDelta: WELCOME_BONUS, referenceId: userId, description: null, daysAgo: 1 }]
  let balance = 0
  const transactions = history.map((entry, index): CoinTransaction => {
    balance += entry.amountDelta
    const { daysAgo, ...rest } = entry
    return {
      ...rest,
      id: `coin-tx-${userId}-${index + 1}`,
      balanceAfter: balance,
      createdAt: new Date(Date.now() - daysAgo * 86_400_000 + index * 60_000).toISOString(),
    }
  })
  return { transactions: transactions.reverse(), lockedBonus: unlocked ? 0 : WELCOME_BONUS }
}

async function wallet() {
  const user = await currentUser()
  if (!store.has(user.id)) store.set(user.id, build(user.id))
  return store.get(user.id)!
}

export async function getWallet(): Promise<CoinWallet> {
  await mockDelay()
  const { transactions, lockedBonus } = await wallet()
  const balance = transactions[0]?.balanceAfter ?? 0
  return { balance, availableBalance: balance - lockedBonus, ...POLICY }
}

export async function getTransactions({ page = 1, limit = 20 }: CoinTransactionQuery = {}): Promise<CoinTransactionPage> {
  await mockDelay()
  const { transactions } = await wallet()
  // Như BE: page >= 1, limit 1..100
  const safePage = Math.max(1, page)
  const safeLimit = Math.min(100, Math.max(1, limit))
  const start = (safePage - 1) * safeLimit
  return {
    items: transactions.slice(start, start + safeLimit).map((t) => ({ ...t })),
    page: safePage,
    limit: safeLimit,
    total: transactions.length,
  }
}

/** Trừ Coin mock khi đặt hàng hoặc tạo link PayOS đơn đấu giá */
export async function redeemCoinsForOrder(orderId: string, coins: number): Promise<void> {
  if (!Number.isInteger(coins) || coins <= 0) return
  const entry = await wallet()
  const currentBalance = entry.transactions[0]?.balanceAfter ?? 0
  const available = currentBalance - entry.lockedBonus
  if (coins > available) {
    throw new ApiError({
      statusCode: 400,
      errorCode: 'COIN_INSUFFICIENT_BALANCE',
      message: 'The available Coin balance is too low',
    })
  }
  const user = await currentUser()
  entry.transactions.unshift({
    id: `coin-tx-${user.id}-${entry.transactions.length + 1}`,
    amountDelta: -coins,
    balanceAfter: currentBalance - coins,
    sourceType: 'CHECKOUT_REDEEM',
    referenceId: orderId,
    description: null,
    createdAt: new Date().toISOString(),
  })
}
