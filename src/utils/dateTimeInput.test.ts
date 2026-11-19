import { describe, expect, it } from 'vitest'
import { isPastDateTimeLocal, minDateTimeLocal, minEndDateTimeLocal, toDateTimeLocal } from './dateTimeInput'

// Test chạy với TZ=UTC (vitest.config.ts) nên giờ máy = UTC
const NOW = Date.parse('2026-11-19T10:00:30Z')

describe('toDateTimeLocal', () => {
  it('đổi Date / mốc ms / ISO sang dạng ô datetime-local', () => {
    expect(toDateTimeLocal(new Date('2026-11-19T09:05:00Z'))).toBe('2026-11-19T09:05')
    expect(toDateTimeLocal(Date.parse('2026-01-02T03:04:59Z'))).toBe('2026-01-02T03:04')
    expect(toDateTimeLocal('2026-12-31T23:59:00Z')).toBe('2026-12-31T23:59')
  })

  it('trống hoặc sai định dạng thì chuỗi rỗng', () => {
    expect(toDateTimeLocal(null)).toBe('')
    expect(toDateTimeLocal(undefined)).toBe('')
    expect(toDateTimeLocal('')).toBe('')
    expect(toDateTimeLocal('not a date')).toBe('')
  })
})

describe('minDateTimeLocal (không cho chọn quá khứ)', () => {
  it('mặc định là phút kế tiếp của bây giờ (làm tròn lên)', () => {
    expect(minDateTimeLocal(NOW)).toBe('2026-11-19T10:01')
  })

  it('cộng thời gian chờ tối thiểu rồi làm tròn lên phút', () => {
    expect(minDateTimeLocal(NOW, 5)).toBe('2026-11-19T10:06')
    expect(minDateTimeLocal(new Date('2026-11-19T10:00:00Z'), 5)).toBe('2026-11-19T10:05')
  })

  it('qua ngày, qua năm vẫn đúng', () => {
    expect(minDateTimeLocal(Date.parse('2026-12-31T23:58:10Z'), 5)).toBe('2027-01-01T00:04')
  })

  it('thời gian chờ âm coi như 0', () => {
    expect(minDateTimeLocal(NOW, -10)).toBe('2026-11-19T10:01')
  })
})

describe('minEndDateTimeLocal', () => {
  it('giờ bắt đầu + thời lượng tối thiểu', () => {
    expect(minEndDateTimeLocal('2026-11-20T08:00', 60, NOW)).toBe('2026-11-20T09:00')
  })

  it('chưa chọn giờ bắt đầu thì tính từ bây giờ', () => {
    expect(minEndDateTimeLocal('', 60, NOW)).toBe('2026-11-19T11:01')
    expect(minEndDateTimeLocal('abc', 60, NOW)).toBe('2026-11-19T11:01')
  })
})

describe('isPastDateTimeLocal', () => {
  it('giờ đã qua là true, giờ tương lai là false', () => {
    expect(isPastDateTimeLocal('2026-11-19T09:59', NOW)).toBe(true)
    expect(isPastDateTimeLocal('2025-01-01T00:00', NOW)).toBe(true)
    expect(isPastDateTimeLocal('2026-11-19T10:01', NOW)).toBe(false)
  })

  it('trống hoặc sai định dạng thì false (để kiểm tra "chưa chọn" lo)', () => {
    expect(isPastDateTimeLocal('', NOW)).toBe(false)
    expect(isPastDateTimeLocal('abc', NOW)).toBe(false)
  })
})
