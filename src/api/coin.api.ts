// Ví Coin (BE-COIN-01/02, Hoàng). Cần đăng nhập. Giữ đúng field BE trả.
// Dùng Coin khi thanh toán (useCoins ở checkout / link PayOS) nằm ở orders.api / payments.api.
import type { CoinTransactionPage, CoinTransactionQuery, CoinWallet } from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

// GET /coins/me: { balance, availableBalance, vndPerCoin, maxDiscountPercent, minCashPayableVnd }
export async function getWallet(): Promise<CoinWallet> {
  const { data } = await http.get<CoinWallet>(ENDPOINTS.coins.me)
  return data
}

// GET /coins/me/transactions?page&limit: BE trả { items, page, limit, total } nằm trong data (không có meta)
export async function getTransactions({ page = 1, limit = 20 }: CoinTransactionQuery = {}): Promise<CoinTransactionPage> {
  const { data } = await http.get<CoinTransactionPage>(ENDPOINTS.coins.transactions, { params: { page, limit } })
  return data
}
