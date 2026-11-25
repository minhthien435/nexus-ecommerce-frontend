import { afterAll, describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import type { SellerDashboardStats } from '@/types'
import {
  buildOrderStatusBreakdown,
  buildRevenueChartPoints,
  formatChartDateLabel,
  formatReputationDelta,
  formatSkuVariantAttributes,
  isSellerDashboardEmpty,
  reputationDeltaTone,
  reputationSourceLabelKey,
} from './sellerAnalytics'

describe('sellerAnalytics: biểu đồ doanh thu & ngày theo ngôn ngữ', () => {
  afterAll(() => i18n.changeLanguage('en'))

  it('định dạng nhãn ngày biểu đồ theo tiếng Việt và tiếng Anh, giữ đúng ngày VN', async () => {
    await i18n.changeLanguage('vi')
    const viLabels = formatChartDateLabel('2026-11-25')
    expect(viLabels.shortLabel).toContain('25')
    expect(viLabels.fullDateLabel).toContain('25')

    await i18n.changeLanguage('en')
    const enLabels = formatChartDateLabel('2026-11-25')
    expect(enLabels.shortLabel).toContain('25')
    expect(enLabels.fullDateLabel).toContain('Nov')

    const fallback = formatChartDateLabel('invalid-date')
    expect(fallback).toEqual({ shortLabel: 'invalid-date', fullDateLabel: 'invalid-date' })
  })

  it('chuyển chuỗi dailyRevenue thành cột phần trăm có sàn 6% cho cột nhỏ hơn 6%', () => {
    const chart = buildRevenueChartPoints(
      [
        { date: '2026-11-23', revenue: 0, orderCount: 0 },
        { date: '2026-11-24', revenue: 10_000, orderCount: 1 },
        { date: '2026-11-25', revenue: 1_000_000, orderCount: 3 },
      ],
      'en-US',
    )

    expect(chart.hasRevenue).toBe(true)
    expect(chart.maxRevenue).toBe(1_000_000)
    expect(chart.points[0].heightPercent).toBe(0)
    expect(chart.points[1].heightPercent).toBe(6)
    expect(chart.points[2].heightPercent).toBe(100)
  })

  it('trả hasRevenue=false và mọi cột 0% khi shop chưa có doanh thu', () => {
    const chart = buildRevenueChartPoints(
      [
        { date: '2026-11-24', revenue: 0, orderCount: 0 },
        { date: '2026-11-25', revenue: -100, orderCount: 0 },
      ],
      'vi-VN',
    )

    expect(chart.hasRevenue).toBe(false)
    expect(chart.maxRevenue).toBe(0)
    expect(chart.points.every((p) => p.heightPercent === 0)).toBe(true)
  })
})

describe('sellerAnalytics: thống kê đơn hàng, top SKU & trạng thái rỗng', () => {
  it('sắp xếp orderStatusCounts theo ưu tiên nghiệp vụ và tính đúng % & màu', () => {
    const rows = buildOrderStatusBreakdown({
      CANCELLED: 1,
      COMPLETED: 5,
      PAID: 2,
      IGNORED_ZERO: 0,
      CUSTOM_STATUS: 2,
    })

    expect(rows.map((r) => r.status)).toEqual(['PAID', 'COMPLETED', 'CANCELLED', 'CUSTOM_STATUS'])
    expect(rows[0]).toEqual({ status: 'PAID', count: 2, percent: 20, tone: 'info' })
    expect(rows[1]).toEqual({ status: 'COMPLETED', count: 5, percent: 50, tone: 'success' })
    expect(rows[2]).toEqual({ status: 'CANCELLED', count: 1, percent: 10, tone: 'danger' })
    expect(rows[3]).toEqual({ status: 'CUSTOM_STATUS', count: 2, percent: 20, tone: 'neutral' })
    expect(buildOrderStatusBreakdown({})).toEqual([])
  })

  it('định dạng thuộc tính biến thể SKU và nhận diện dashboard trống cho shop mới', () => {
    expect(formatSkuVariantAttributes(null)).toBeNull()
    expect(formatSkuVariantAttributes({ color: '', note: null })).toBeNull()
    expect(formatSkuVariantAttributes({ Color: 'Black', Size: 'M' })).toBe('Color: Black · Size: M')

    const emptyStats: SellerDashboardStats = {
      period: { days: 7, startDate: '2026-11-19', endDate: '2026-11-25' },
      summary: {
        grossRevenue: 0,
        refundedAmount: 0,
        netRevenue: 0,
        totalOrders: 0,
        successfulOrders: 0,
        cancelledOrders: 0,
        refundedOrders: 0,
        flashDealSoldUnits: 0,
        successfulAuctionSessions: 0,
      },
      orderStatusCounts: {},
      dailyRevenue: [],
      topSkus: [],
    }
    expect(isSellerDashboardEmpty(emptyStats)).toBe(true)
    expect(
      isSellerDashboardEmpty({
        ...emptyStats,
        summary: { ...emptyStats.summary, totalOrders: 1 },
      }),
    ).toBe(false)
  })
})

describe('sellerAnalytics: mã lý do & biến động điểm uy tín', () => {
  it('map đúng mã đã biết của BE và dùng nhánh dự phòng cho mã lạ', () => {
    expect(reputationSourceLabelKey('ORDER_COMPLETION', 5)).toBe(
      'dashboard.reputationHistory.reasons.ORDER_COMPLETION',
    )
    expect(reputationSourceLabelKey('SHOP_PROFILE_COMPLETION', 10)).toBe(
      'dashboard.reputationHistory.reasons.SHOP_PROFILE_COMPLETION',
    )
    expect(reputationSourceLabelKey('DISPUTE_PENALTY', -10)).toBe(
      'dashboard.reputationHistory.reasons.DISPUTE_PENALTY',
    )
    expect(reputationSourceLabelKey('ADMIN_MANUAL_PENALTY', -5)).toBe(
      'dashboard.reputationHistory.reasons.UNKNOWN_PENALTY',
    )
    expect(reputationSourceLabelKey('SEASONAL_BONUS', 3)).toBe(
      'dashboard.reputationHistory.reasons.UNKNOWN_REWARD',
    )
    expect(reputationSourceLabelKey('SOMETHING_NEW', 0)).toBe(
      'dashboard.reputationHistory.reasons.UNKNOWN_NEUTRAL',
    )
  })

  it('định dạng dấu +/− và sắc thái biến động điểm', () => {
    expect(formatReputationDelta(5)).toBe('+5')
    expect(formatReputationDelta(-10)).toBe('−10')
    expect(formatReputationDelta(0)).toBe('0')

    expect(reputationDeltaTone(5)).toBe('positive')
    expect(reputationDeltaTone(-1)).toBe('negative')
    expect(reputationDeltaTone(0)).toBe('neutral')
  })
})
