// Lịch sử kho (FE-INV-01): mốc ngày gửi BE, nhãn loại biến động, người làm, biến động có dấu
import { afterEach, describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import { formatStockDelta, historyActorLabel, historyDateRange, ledgerTypeLabel, summarizeStock } from './inventory'

afterEach(async () => {
  await i18n.changeLanguage('en')
})

describe('historyDateRange', () => {
  it('"từ ngày" = 0 giờ, "đến ngày" = 23:59:59.999 theo giờ máy (BE lọc created_at <= to)', () => {
    const { from, to } = historyDateRange('2026-11-20', '2026-11-25')
    const start = new Date(from!)
    const end = new Date(to!)
    expect([start.getFullYear(), start.getMonth(), start.getDate(), start.getHours(), start.getMinutes()]).toEqual([2026, 10, 20, 0, 0])
    expect([end.getFullYear(), end.getMonth(), end.getDate(), end.getHours(), end.getMinutes(), end.getSeconds(), end.getMilliseconds()]).toEqual([
      2026, 10, 25, 23, 59, 59, 999,
    ])
  })

  it('cùng 1 ngày: lấy trọn ngày đó', () => {
    const { from, to } = historyDateRange('2026-11-25', '2026-11-25')
    expect(Date.parse(to!) - Date.parse(from!)).toBe(24 * 3_600_000 - 1)
  })

  it('bỏ trống hoặc sai dạng → không gửi', () => {
    expect(historyDateRange()).toEqual({ from: undefined, to: undefined })
    expect(historyDateRange('', null)).toEqual({ from: undefined, to: undefined })
    expect(historyDateRange('25/11/2026', '2026-13-45')).toEqual({ from: undefined, to: undefined })
  })
})

describe('nhãn lịch sử kho', () => {
  it('loại biến động theo ngôn ngữ giao diện', async () => {
    expect(ledgerTypeLabel('ORDER_DEDUCT')).toBe('Sold')
    await i18n.changeLanguage('vi')
    expect(ledgerTypeLabel('ORDER_DEDUCT')).toBe('Đã bán')
    expect(ledgerTypeLabel('RESTOCK')).toBe('Nhập thêm hàng')
  })

  it('loại BE mới mà FE chưa có nhãn → hiện mã gốc', () => {
    expect(ledgerTypeLabel('AUCTION_DEDUCT')).toBe('AUCTION_DEDUCT')
  })

  it('actorId null là hệ thống (dịch), có actor thì hiện tên BE trả', async () => {
    expect(historyActorLabel({ actorId: null, actorName: 'System' })).toBe('System')
    await i18n.changeLanguage('vi')
    expect(historyActorLabel({ actorId: null, actorName: 'System' })).toBe('Hệ thống')
    expect(historyActorLabel({ actorId: 'u1', actorName: 'Công Thành' })).toBe('Công Thành')
  })

  it('biến động có dấu, dùng dấu trừ Unicode', () => {
    expect(formatStockDelta(20)).toBe('+20')
    expect(formatStockDelta(-2)).toBe('−2')
    expect(formatStockDelta(0)).toBe('0')
    expect(formatStockDelta(1500)).toBe('+1,500')
  })
})

describe('summarizeStock', () => {
  it('cộng 4 thẻ số liệu', () => {
    const item = { skuId: 's', skuCode: 'S', productName: 'P', variant: '', isActive: true }
    expect(
      summarizeStock([
        { ...item, onHand: 10, reserved: 2, available: 8 },
        { ...item, onHand: 3, reserved: 0, available: 3 },
      ]),
    ).toEqual({ totalSkus: 2, onHand: 13, reserved: 2, lowStock: 1 })
  })
})
