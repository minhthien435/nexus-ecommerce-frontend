// Các hàm nhỏ: sản phẩm, tồn kho, hoàn tiền, ô nhập số, lỗi chat / support
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/api/client/errors'
import type { InventoryItem, OrderRefund } from '@/types'
import { chatErrorCode, chatErrorText } from './chatErrors'
import { summarizeStock } from './inventory'
import { numberField } from './numberField'
import { isOutOfStock, isVisibleToBuyers } from './product'
import { hasRefundPayee } from './refund'
import { supportErrorKey, supportErrorText } from './supportErrors'
import i18n from '@/i18n'

describe('sản phẩm (BR-03)', () => {
  it('hết hàng khi trạng thái OUT_OF_STOCK hoặc tồn khả dụng = 0', () => {
    expect(isOutOfStock({ status: 'OUT_OF_STOCK', availableQuantity: 9 })).toBe(true)
    expect(isOutOfStock({ status: 'ACTIVE', availableQuantity: 0 })).toBe(true)
    expect(isOutOfStock({ status: 'ACTIVE', availableQuantity: 3 })).toBe(false)
  })

  it('người mua chỉ thấy ACTIVE và OUT_OF_STOCK', () => {
    expect(isVisibleToBuyers({ status: 'ACTIVE' })).toBe(true)
    expect(isVisibleToBuyers({ status: 'OUT_OF_STOCK' })).toBe(true)
    expect(isVisibleToBuyers({ status: 'DRAFT' })).toBe(false)
    expect(isVisibleToBuyers({ status: 'ARCHIVED' })).toBe(false)
  })
})

describe('summarizeStock', () => {
  it('cộng tồn kho và đếm SKU sắp hết (≤ 5)', () => {
    const items = [
      { onHand: 10, reserved: 2, available: 8 },
      { onHand: 4, reserved: 1, available: 3 },
      { onHand: 5, reserved: 0, available: 5 },
    ] as InventoryItem[]
    expect(summarizeStock(items)).toEqual({ totalSkus: 3, onHand: 19, reserved: 3, lowStock: 2 })
  })
})

describe('hasRefundPayee', () => {
  const refund = { buyerBankName: 'MB Bank', buyerAccountNumber: '0987', buyerAccountHolderName: 'AN' } as OrderRefund

  it('đủ 3 ô thì đã có tài khoản nhận tiền', () => {
    expect(hasRefundPayee(refund)).toBe(true)
  })

  it('thiếu 1 ô là chưa có', () => {
    expect(hasRefundPayee({ ...refund, buyerAccountNumber: null } as unknown as OrderRefund)).toBe(false)
  })
})

describe('numberField', () => {
  const price = numberField('Price', 1_000_000, { unit: '₫' })
  const weight = numberField('Weight', 100, { decimals: true })

  it('nhận số nguyên, bỏ trống được', () => {
    expect(price.isValidSync('5000')).toBe(true)
    expect(price.isValidSync('')).toBe(true)
  })

  it('không nhận khoảng trắng giữa số, số lẻ khi không cho phép', () => {
    expect(() => price.validateSync('1 000')).toThrow('Price can only contain digits')
    expect(price.isValidSync('12.5')).toBe(false)
  })

  it('vượt trần thì báo kèm đơn vị', () => {
    expect(() => price.validateSync('2000000')).toThrow('Price cannot be more than 1,000,000₫')
  })

  it('chữ thì báo không phải số', () => {
    expect(() => price.validateSync('abc')).toThrow('Price must be a number')
  })

  it('cho phép tối đa 2 số lẻ khi decimals', () => {
    expect(weight.isValidSync('12.55')).toBe(true)
    expect(() => weight.validateSync('12.555')).toThrow('up to 2 decimals')
  })
})

describe('lỗi chat / AI', () => {
  it('mã BE có trong bảng thì dùng câu của bảng', () => {
    const error = new ApiError({ statusCode: 429, errorCode: 'AI_RATE_LIMITED', message: 'Too many' })
    expect(chatErrorCode(error)).toBe('AI_RATE_LIMITED')
    expect(chatErrorText(error)).toBe('You are sending messages too fast. Please wait a moment.')
  })

  it('BE chưa gửi mã: nhận ra theo câu chữ gốc', () => {
    const error = new ApiError({ statusCode: 404, errorCode: 'NOT_FOUND', message: 'Active shop not found' })
    expect(chatErrorCode(error)).toBe('CHAT_SHOP_NOT_FOUND')
    expect(chatErrorText(error)).toBe('This shop is not available for chat right now.')
  })

  it('không nhận ra thì giữ câu thân thiện của ApiError', () => {
    const error = new ApiError({ statusCode: 500, errorCode: 'X', message: 'boom' })
    expect(chatErrorCode(error)).toBe('')
    expect(chatErrorText(error)).toBe(error.message)
  })
})

describe('lỗi Support Desk', () => {
  it('mã quen thuộc có câu riêng cho nhân viên (cả en và vi)', async () => {
    const error = new ApiError({ statusCode: 409, errorCode: 'DISPUTE_WINDOW_EXPIRED', message: 'expired' })
    expect(supportErrorKey('DISPUTE_WINDOW_EXPIRED')).toBe('errors.DISPUTE_WINDOW_EXPIRED')
    expect(supportErrorKey('UNKNOWN')).toBeNull()
    expect(supportErrorText(error)).toBe('The 72-hour dispute window has expired.')
    await i18n.changeLanguage('vi')
    expect(supportErrorText(error)).toBe('Thời hạn khiếu nại 72 giờ đã kết thúc.')
    await i18n.changeLanguage('en')
  })

  it('mã lạ giữ câu thân thiện của ApiError', () => {
    const error = new ApiError({ statusCode: 500, errorCode: 'X', message: 'boom' })
    expect(supportErrorText(error)).toBe(error.message)
  })
})
