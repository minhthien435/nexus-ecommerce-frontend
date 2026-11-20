import { describe, expect, it } from 'vitest'
import {
  applyCoinDiscount,
  clampRedeemCoins,
  COIN_SOURCE_LABEL,
  coinSourceLabel,
  coinTotalPages,
  coinTransactionOrderPath,
  formatCoinDelta,
  formatCoins,
  lockedCoins,
  maxRedeemableCoins,
  orderCoinLimit,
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

describe('orderCoinLimit & maxRedeemableCoins', () => {
  it('chặn trần 30% tiền hàng khi đơn giá trị lớn', () => {
    expect(orderCoinLimit(100_000, 130_000)).toBe(30_000)
    expect(orderCoinLimit(100_000, 100_000)).toBe(30_000)
  })

  it('giữ phần trả qua PayOS >= 10.000₫ khi đơn nhỏ', () => {
    // subtotal 12.000 -> 30% là 3.600, nhưng 12.000 - 10.000 = 2.000
    expect(orderCoinLimit(12_000, 12_000)).toBe(2_000)
    // subtotal 20.000 -> 30% là 6.000, 20.000 - 10.000 = 10.000 -> lấy min = 6.000
    expect(orderCoinLimit(20_000, 20_000)).toBe(6_000)
  })

  it('trả 0 khi tổng đơn <= 10.000₫ hoặc số liệu không hợp lệ', () => {
    expect(orderCoinLimit(10_000, 10_000)).toBe(0)
    expect(orderCoinLimit(8_000, 8_000)).toBe(0)
    expect(orderCoinLimit(Number.NaN, Number.NaN)).toBe(0)
  })

  it('chỉ dùng availableBalance, không dùng vượt quá số khả dụng', () => {
    expect(maxRedeemableCoins({ subtotal: 200_000, total: 230_000, availableBalance: 38_080 })).toBe(38_080)
    expect(maxRedeemableCoins({ subtotal: 200_000, total: 230_000, availableBalance: 0 })).toBe(0)
    expect(maxRedeemableCoins({ subtotal: 200_000, total: 230_000, availableBalance: -50 })).toBe(0)
    expect(maxRedeemableCoins({ subtotal: 200_000, total: 230_000, availableBalance: Number.NaN })).toBe(0)
  })

  it('hỗ trợ policy tuỳ chỉnh và fallback giá trị không hợp lệ', () => {
    expect(orderCoinLimit(100_000, 100_000, { vndPerCoin: 10, maxDiscountPercent: 50, minCashPayableVnd: 10_000 })).toBe(5_000)
    expect(orderCoinLimit(100_000, 100_000, { vndPerCoin: 0, maxDiscountPercent: -1, minCashPayableVnd: -5 })).toBe(30_000)
  })
})

describe('clampRedeemCoins & applyCoinDiscount', () => {
  it('ép số coin vào [0, maxCoins] và bỏ phần thập phân', () => {
    expect(clampRedeemCoins(-10, 5_000)).toBe(0)
    expect(clampRedeemCoins(Number.NaN, 5_000)).toBe(0)
    expect(clampRedeemCoins(1_500.9, 5_000)).toBe(1_500)
    expect(clampRedeemCoins(99_999, 5_000)).toBe(5_000)
    expect(clampRedeemCoins(1_000, 0)).toBe(0)
  })

  it('tính discountAmount và payableAmount chuẩn khi có phí ship', () => {
    const res = applyCoinDiscount({
      subtotal: 100_000,
      shippingFee: 30_000,
      requestedCoins: 50_000,
      availableBalance: 38_080,
    })
    expect(res).toEqual({
      maxCoins: 30_000,
      useCoins: 30_000,
      coinDiscountAmount: 30_000,
      payableAmount: 100_000,
    })
  })

  it('tính đúng khi truyền total trực tiếp và giá trị NaN', () => {
    expect(
      applyCoinDiscount({
        subtotal: 50_000,
        total: 50_000,
        requestedCoins: 10_000,
        availableBalance: 20_000,
      }),
    ).toEqual({
      maxCoins: 15_000,
      useCoins: 10_000,
      coinDiscountAmount: 10_000,
      payableAmount: 40_000,
    })

    expect(
      applyCoinDiscount({
        subtotal: Number.NaN,
        shippingFee: Number.NaN,
        requestedCoins: 1_000,
        availableBalance: 1_000,
      }),
    ).toEqual({
      maxCoins: 0,
      useCoins: 0,
      coinDiscountAmount: 0,
      payableAmount: 0,
    })
  })
})

describe('M5: Coin max-discount edge cases', () => {
  it('Case 1: nhập số Coin bằng 100% tiền hàng bị kẹp về mức tối đa 30%, không bao giờ giảm 100%', () => {
    const res = applyCoinDiscount({
      subtotal: 100_000,
      shippingFee: 0,
      requestedCoins: 100_000,
      availableBalance: 200_000,
    })
    expect(res).toEqual({
      maxCoins: 30_000,
      useCoins: 30_000,
      coinDiscountAmount: 30_000,
      payableAmount: 70_000,
    })
    expect(res.coinDiscountAmount).toBeLessThan(100_000)
  })

  it('Case 2: đơn 100.000₫ + ship 30.000₫ -> tối đa 30.000 Coin, PayOS còn 100.000₫', () => {
    const res = applyCoinDiscount({
      subtotal: 100_000,
      shippingFee: 30_000,
      requestedCoins: 130_000,
      availableBalance: 50_000,
    })
    expect(res).toEqual({
      maxCoins: 30_000,
      useCoins: 30_000,
      coinDiscountAmount: 30_000,
      payableAmount: 100_000,
    })
  })

  it('Case 3: đơn 12.000₫ -> tối đa 2.000 Coin để PayOS còn >= 10.000₫', () => {
    const res = applyCoinDiscount({
      subtotal: 12_000,
      shippingFee: 0,
      requestedCoins: 3_600,
      availableBalance: 10_000,
    })
    expect(res).toEqual({
      maxCoins: 2_000,
      useCoins: 2_000,
      coinDiscountAmount: 2_000,
      payableAmount: 10_000,
    })
  })

  it('Case 4: đơn <= 10.000₫ -> 0 Coin (không được giảm, PayOS không xuống dưới 10.000₫)', () => {
    for (const amount of [10_000, 9_500, 5_000]) {
      const res = applyCoinDiscount({
        subtotal: amount,
        shippingFee: 0,
        requestedCoins: 3_000,
        availableBalance: 50_000,
      })
      expect(res).toEqual({
        maxCoins: 0,
        useCoins: 0,
        coinDiscountAmount: 0,
        payableAmount: amount,
      })
    }
  })

  it('Case 5: tài khoản chỉ có Coin chào mừng còn khóa -> 0 Coin khả dụng (chỉ tính availableBalance)', () => {
    const newAccountWallet = {
      balance: 10_000,
      availableBalance: 0,
      vndPerCoin: 1,
      maxDiscountPercent: 30,
      minCashPayableVnd: 10_000,
    }
    expect(lockedCoins(newAccountWallet)).toBe(10_000)
    const res = applyCoinDiscount({
      subtotal: 200_000,
      shippingFee: 30_000,
      requestedCoins: 10_000,
      availableBalance: newAccountWallet.availableBalance,
      policy: newAccountWallet,
    })
    expect(res).toEqual({
      maxCoins: 0,
      useCoins: 0,
      coinDiscountAmount: 0,
      payableAmount: 230_000,
    })
  })

  it('Case 10: đơn Flash Deal + Coin -> trần 30% tính trên tiền hàng sau giá Flash, không tính trên giá gốc', () => {
    const flashPrice = 100_000 // regularPrice = 200_000, nhưng tiền hàng sau giá Flash là 100_000
    const res = applyCoinDiscount({
      subtotal: flashPrice,
      shippingFee: 30_000,
      requestedCoins: 60_000, // 30% của giá gốc 200_000
      availableBalance: 100_000,
    })
    expect(res).toEqual({
      maxCoins: 30_000,
      useCoins: 30_000,
      coinDiscountAmount: 30_000,
      payableAmount: 100_000,
    })
  })
})
