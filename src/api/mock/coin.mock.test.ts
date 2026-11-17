// Mock Coin phải giữ đúng dạng dữ liệu và luật như BE, vì cả nhóm FE dựng giao diện dựa trên nó trước khi có DB thật
import { describe, expect, it, vi } from 'vitest'

const user = { id: 'usr-001' }
vi.mock('./session', () => ({ currentUser: async () => user }))
vi.mock('./store', () => ({ mockDelay: async () => {} }))

const { getTransactions, getWallet, redeemCoinsForOrder } = await import('./coin.mock')

describe('coin.mock', () => {
  it('người mua đã có đơn thanh toán: Coin chào mừng đã mở, số dư khớp dòng lịch sử mới nhất', async () => {
    user.id = 'usr-001'
    const wallet = await getWallet()
    const { items } = await getTransactions({ limit: 100 })
    expect(wallet.balance).toBe(items[0].balanceAfter)
    expect(wallet.availableBalance).toBe(wallet.balance)
    expect(wallet).toMatchObject({ vndPerCoin: 1, maxDiscountPercent: 30, minCashPayableVnd: 10_000 })
  })

  it('lịch sử mới nhất trước, balanceAfter cộng dồn đúng', async () => {
    user.id = 'usr-001'
    const { items } = await getTransactions({ limit: 100 })
    const oldestFirst = [...items].reverse()
    let running = 0
    for (const tx of oldestFirst) {
      running += tx.amountDelta
      expect(tx.balanceAfter).toBe(running)
    }
    expect(Date.parse(items[0].createdAt)).toBeGreaterThan(Date.parse(items[items.length - 1].createdAt))
  })

  it('tài khoản mới: 10.000 Coin chào mừng còn khóa', async () => {
    user.id = 'usr-new'
    expect(await getWallet()).toMatchObject({ balance: 10_000, availableBalance: 0 })
  })

  it('phân trang như BE: page tối thiểu 1, limit 1..100', async () => {
    user.id = 'usr-001'
    const page2 = await getTransactions({ page: 2, limit: 3 })
    expect(page2).toMatchObject({ page: 2, limit: 3 })
    expect(page2.items).toHaveLength(3)
    expect((await getTransactions({ page: 0, limit: 500 })).limit).toBe(100)
    expect((await getTransactions({ page: -1 })).page).toBe(1)
  })

  it('trừ Coin theo availableBalance, vượt số khả dụng báo COIN_INSUFFICIENT_BALANCE', async () => {
    user.id = 'usr-new'
    await expect(redeemCoinsForOrder('ord-test', 100)).rejects.toMatchObject({
      errorCode: 'COIN_INSUFFICIENT_BALANCE',
    })

    user.id = 'usr-001'
    const before = await getWallet()
    await redeemCoinsForOrder('ord-test', 1_000)
    const after = await getWallet()
    expect(after.availableBalance).toBe(before.availableBalance - 1_000)
  })
})
