// 2 tiện ích lưu dữ liệu trên trình duyệt (localStorage): tài khoản nhận hoàn tiền và mã thanh toán PayOS
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { hasPayosOrderLink, orderIdOfPayosCode, rememberPayosOrder } from './payosReturn'
import { describeRefundAccount, forgetRefundAccount, loadRefundAccount, saveRefundAccount } from './refundAccountMemory'

const account = { bankName: 'MB Bank', accountNumber: '0987654321', accountHolderName: 'NGUYEN VAN A' }

beforeEach(() => localStorage.clear())

describe('refundAccountMemory', () => {
  it('lưu rồi đọc lại đúng tài khoản của từng người dùng', () => {
    saveRefundAccount('user-1', account)
    expect(loadRefundAccount('user-1')).toEqual(account)
    expect(loadRefundAccount('user-2')).toBeNull()
  })

  it('chưa đăng nhập thì không lưu, không đọc', () => {
    saveRefundAccount(null, account)
    expect(localStorage.length).toBe(0)
    expect(loadRefundAccount(undefined)).toBeNull()
  })

  it('Forget xoá tài khoản đã lưu', () => {
    saveRefundAccount('user-1', account)
    forgetRefundAccount('user-1')
    expect(loadRefundAccount('user-1')).toBeNull()
  })

  it('dữ liệu hỏng hoặc thiếu ô thì coi như chưa lưu', () => {
    localStorage.setItem('nexus:refund-account:user-1', '{not json')
    expect(loadRefundAccount('user-1')).toBeNull()
    localStorage.setItem('nexus:refund-account:user-1', JSON.stringify({ bankName: 'MB Bank' }))
    expect(loadRefundAccount('user-1')).toBeNull()
  })

  it('trình duyệt chặn localStorage thì không văng lỗi', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() => saveRefundAccount('user-1', account)).not.toThrow()
    expect(() => forgetRefundAccount('user-1')).not.toThrow()
    expect(loadRefundAccount('user-1')).toBeNull()
  })

  it('mô tả ngắn chỉ lộ 4 số cuối', () => {
    expect(describeRefundAccount(account)).toBe('MB Bank ****4321')
  })
})

describe('payosReturn', () => {
  it('nhớ orderCode của PayOS → id đơn của Nexus và kiểm tra đã tạo link chưa', () => {
    rememberPayosOrder(123456, 'order-uuid-1')
    expect(orderIdOfPayosCode('123456')).toBe('order-uuid-1')
    expect(hasPayosOrderLink('order-uuid-1')).toBe(true)
    expect(hasPayosOrderLink('order-uuid-unknown')).toBe(false)
    expect(hasPayosOrderLink(null)).toBe(false)
    expect(hasPayosOrderLink('')).toBe(false)
  })

  it('mã lạ hoặc trống thì trả null', () => {
    expect(orderIdOfPayosCode('999')).toBeNull()
    expect(orderIdOfPayosCode(null)).toBeNull()
  })

  it('chỉ giữ 10 đơn gần nhất', () => {
    for (let i = 1; i <= 12; i++) rememberPayosOrder(i, `order-${i}`)
    expect(orderIdOfPayosCode('1')).toBeNull()
    expect(orderIdOfPayosCode('2')).toBeNull()
    expect(orderIdOfPayosCode('3')).toBe('order-3')
    expect(orderIdOfPayosCode('12')).toBe('order-12')
  })

  it('dữ liệu hỏng thì coi như chưa nhớ đơn nào', () => {
    localStorage.setItem('nexus:payos-orders', '{broken')
    expect(orderIdOfPayosCode('1')).toBeNull()
  })

  it('không lưu được thì không văng lỗi', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() => rememberPayosOrder(1, 'order-1')).not.toThrow()
  })
})
