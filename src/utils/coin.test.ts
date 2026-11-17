import { describe, expect, it } from 'vitest'
import {
  COIN_SOURCE_LABEL,
  coinSourceLabel,
  coinTotalPages,
  coinTransactionOrderPath,
  formatCoinDelta,
  formatCoins,
  lockedCoins,
} from './coin'

describe('coinSourceLabel', () => {
  it('đủ tên cho cả 6 loại BE gửi', () => {
    expect(Object.keys(COIN_SOURCE_LABEL)).toHaveLength(6)
    expect(coinSourceLabel('REGISTER_BONUS')).toBe('Welcome bonus')
    expect(coinSourceLabel('CHECKOUT_REDEEM')).toBe('Used to pay for an order')
    expect(coinSourceLabel('REWARD_REVOKE')).toBe('Reward taken back after a refund')
  })

  it('loại BE mới mà FE chưa biết thì ghi chung chung, không hiện mã', () => {
    expect(coinSourceLabel('SOMETHING_NEW')).toBe('Coin balance updated')
  })
})

describe('định dạng số Coin', () => {
  it('ngăn nghìn bằng dấu phẩy, bỏ số lẻ', () => {
    expect(formatCoins(10000)).toBe('10,000')
    expect(formatCoins(12990.9)).toBe('12,990')
    expect(formatCoins(0)).toBe('0')
  })

  it('cộng / trừ có dấu, dấu trừ thật', () => {
    expect(formatCoinDelta(12990)).toBe('+12,990')
    expect(formatCoinDelta(-8000)).toBe('−8,000')
    expect(formatCoinDelta(0)).toBe('0')
  })
})

describe('lockedCoins', () => {
  it('Coin chào mừng còn khóa = số dư − số dùng được', () => {
    expect(lockedCoins({ balance: 10000, availableBalance: 0 })).toBe(10000)
    expect(lockedCoins({ balance: 28080, availableBalance: 28080 })).toBe(0)
  })

  it('không bao giờ âm', () => {
    expect(lockedCoins({ balance: 100, availableBalance: 200 })).toBe(0)
  })
})

describe('coinTransactionOrderPath', () => {
  it('dòng gắn với đơn hàng mở trang đơn', () => {
    expect(coinTransactionOrderPath({ sourceType: 'CHECKOUT_REDEEM', referenceId: 'ord-2' })).toBe('/account/orders/ord-2')
    expect(coinTransactionOrderPath({ sourceType: 'AUCTION_PAYMENT_REWARD', referenceId: 'ord-1' })).toBe('/account/orders/ord-1')
  })

  it('Coin chào mừng không gắn với đơn nào', () => {
    expect(coinTransactionOrderPath({ sourceType: 'REGISTER_BONUS', referenceId: 'usr-001' })).toBeNull()
  })

  it('thiếu mã tham chiếu thì không có link', () => {
    expect(coinTransactionOrderPath({ sourceType: 'CHECKOUT_REFUND', referenceId: '' })).toBeNull()
  })
})

describe('coinTotalPages', () => {
  it('làm tròn lên, danh sách trống là 0 trang', () => {
    expect(coinTotalPages(41, 20)).toBe(3)
    expect(coinTotalPages(40, 20)).toBe(2)
    expect(coinTotalPages(0, 20)).toBe(0)
    expect(coinTotalPages(5, 0)).toBe(0)
  })
})
