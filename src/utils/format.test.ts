import { describe, expect, it } from 'vitest'
import {
  formatCompact,
  formatCountdown,
  formatCountdownShort,
  formatDateTime,
  formatDuration,
  formatMoney,
  formatVND,
  secondsUntil,
} from './format'

describe('formatVND / formatMoney', () => {
  it('dùng dấu chấm ngăn nghìn và ký hiệu ₫', () => {
    expect(formatVND(1290000)).toBe('1.290.000₫')
  })

  it('null / undefined hiện 0₫', () => {
    expect(formatVND(null)).toBe('0₫')
    expect(formatVND(undefined)).toBe('0₫')
  })

  it('formatMoney luôn ra VND dù truyền loại tiền khác', () => {
    expect(formatMoney(5000, 'USD')).toBe('5.000₫')
  })
})

describe('formatCompact', () => {
  it('dưới 1000 giữ nguyên', () => {
    expect(formatCompact(999)).toBe('999')
  })

  it('từ 1000 rút gọn thành k, bỏ .0', () => {
    expect(formatCompact(1000)).toBe('1k')
    expect(formatCompact(2300)).toBe('2.3k')
  })

  it('từ 10000 không lấy số lẻ', () => {
    expect(formatCompact(15000)).toBe('15k')
  })
})

describe('secondsUntil', () => {
  const now = Date.parse('2026-01-01T00:00:00Z')

  it('đếm số giây tới mốc giờ', () => {
    expect(secondsUntil('2026-01-01T00:00:10Z', now)).toBe(10)
  })

  it('mốc đã qua thì trả 0, không âm', () => {
    expect(secondsUntil('2025-12-31T23:59:00Z', now)).toBe(0)
  })
})

describe('formatCountdown', () => {
  it('giờ:phút:giây có số 0 đứng đầu', () => {
    expect(formatCountdown(3725)).toBe('01:02:05')
    expect(formatCountdown(0)).toBe('00:00:00')
  })

  it('từ 1 ngày trở lên thêm số ngày', () => {
    expect(formatCountdown(93725)).toBe('1d 02:02:05')
  })
})

describe('formatCountdownShort', () => {
  it('còn giờ thì hiện giờ + phút', () => {
    expect(formatCountdownShort(3725)).toBe('01h 02m')
  })

  it('dưới 1 giờ thì hiện phút + giây', () => {
    expect(formatCountdownShort(522)).toBe('08m 42s')
  })
})

describe('formatDuration', () => {
  it('ghép ngày, giờ, phút và bỏ phần bằng 0', () => {
    expect(formatDuration(150)).toBe('2h 30m')
    expect(formatDuration(1620)).toBe('1d 3h')
    expect(formatDuration(1441)).toBe('1d 1m')
  })

  it('0 hoặc số âm hiện 0m', () => {
    expect(formatDuration(0)).toBe('0m')
    expect(formatDuration(-5)).toBe('0m')
  })
})

describe('formatDateTime', () => {
  it('trống hoặc sai định dạng hiện —', () => {
    expect(formatDateTime(null)).toBe('—')
    expect(formatDateTime('')).toBe('—')
    expect(formatDateTime('not a date')).toBe('—')
  })

  it('định dạng ngày giờ kiểu tiếng Anh', () => {
    const text = formatDateTime('2026-11-16T09:30:00Z')
    expect(text).toContain('Nov 16, 2026')
    expect(text).toContain('09:30')
  })
})
