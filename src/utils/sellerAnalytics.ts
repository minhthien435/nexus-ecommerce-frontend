import type {
  SellerDashboardDailyPoint,
  SellerDashboardStats,
} from '@/types'
import { currentIntlLocale } from './format'

export interface RevenueChartPoint {
  date: string
  shortLabel: string
  fullDateLabel: string
  revenue: number
  orderCount: number
  heightPercent: number
}

export interface RevenueChartSeries {
  maxRevenue: number
  hasRevenue: boolean
  points: RevenueChartPoint[]
}

export type OrderStatusTone = 'success' | 'info' | 'warning' | 'danger' | 'neutral'

export interface OrderStatusBreakdownRow {
  status: string
  count: number
  percent: number
  tone: OrderStatusTone
}

export type ReputationReasonKey =
  | 'dashboard.reputationHistory.reasons.ORDER_COMPLETION'
  | 'dashboard.reputationHistory.reasons.SHOP_PROFILE_COMPLETION'
  | 'dashboard.reputationHistory.reasons.DISPUTE_PENALTY'
  | 'dashboard.reputationHistory.reasons.UNKNOWN_REWARD'
  | 'dashboard.reputationHistory.reasons.UNKNOWN_PENALTY'
  | 'dashboard.reputationHistory.reasons.UNKNOWN_NEUTRAL'

const ORDER_STATUS_PRIORITY = [
  'PAID',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'COMPLETED',
  'PENDING_PAYMENT',
  'REFUND_REQUESTED',
  'REFUNDED',
  'CANCELLED',
] as const

const ORDER_STATUS_TONES: Record<string, OrderStatusTone> = {
  COMPLETED: 'success',
  DELIVERED: 'success',
  PAID: 'info',
  PROCESSING: 'info',
  SHIPPED: 'info',
  PENDING_PAYMENT: 'warning',
  REFUND_REQUESTED: 'warning',
  CANCELLED: 'danger',
  REFUNDED: 'danger',
}

const KNOWN_REPUTATION_REASON_KEYS: Record<string, ReputationReasonKey> = {
  ORDER_COMPLETION: 'dashboard.reputationHistory.reasons.ORDER_COMPLETION',
  SHOP_PROFILE_COMPLETION: 'dashboard.reputationHistory.reasons.SHOP_PROFILE_COMPLETION',
  DISPUTE_PENALTY: 'dashboard.reputationHistory.reasons.DISPUTE_PENALTY',
}

/** Định dạng ngày YYYY-MM-DD trên biểu đồ theo ngôn ngữ đang chọn (giữ đúng ngày ở múi giờ VN). */
export function formatChartDateLabel(
  dateIso: string,
  locale = currentIntlLocale(),
): { shortLabel: string; fullDateLabel: string } {
  const parsed = new Date(`${dateIso}T12:00:00+07:00`)
  if (Number.isNaN(parsed.getTime())) {
    return { shortLabel: dateIso, fullDateLabel: dateIso }
  }
  const shortLabel = parsed.toLocaleDateString(locale, {
    day: '2-digit',
    month: locale.startsWith('vi') ? '2-digit' : 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  })
  const fullDateLabel = parsed.toLocaleDateString(locale, {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Ho_Chi_Minh',
  })
  return { shortLabel, fullDateLabel }
}

/** Chuyển chuỗi ngày doanh thu từ BE sang dữ liệu cột (%) để vẽ biểu đồ. */
export function buildRevenueChartPoints(
  dailyRevenue: readonly SellerDashboardDailyPoint[],
  locale = currentIntlLocale(),
): RevenueChartSeries {
  const maxRevenue = dailyRevenue.reduce((max, item) => Math.max(max, Math.max(0, Number(item.revenue) || 0)), 0)
  const points = dailyRevenue.map((item) => {
    const revenue = Math.max(0, Number(item.revenue) || 0)
    const orderCount = Math.max(0, Number(item.orderCount) || 0)
    const heightPercent = maxRevenue > 0 && revenue > 0 ? Math.max(6, Math.round((revenue / maxRevenue) * 100)) : 0
    const { shortLabel, fullDateLabel } = formatChartDateLabel(item.date, locale)
    return {
      date: item.date,
      shortLabel,
      fullDateLabel,
      revenue,
      orderCount,
      heightPercent,
    }
  })
  return {
    maxRevenue,
    hasRevenue: maxRevenue > 0,
    points,
  }
}

/** Chuyển object đếm đơn theo trạng thái của BE thành danh sách có thứ tự, tỷ lệ % và màu ngữ nghĩa. */
export function buildOrderStatusBreakdown(
  orderStatusCounts: Readonly<Record<string, number>>,
): OrderStatusBreakdownRow[] {
  const entries = Object.entries(orderStatusCounts)
    .map(([status, rawCount]) => [status, Math.max(0, Number(rawCount) || 0)] as const)
    .filter(([, count]) => count > 0)

  if (entries.length === 0) return []

  const total = entries.reduce((sum, [, count]) => sum + count, 0)
  const priorityIndex = (status: string) => {
    const idx = (ORDER_STATUS_PRIORITY as readonly string[]).indexOf(status)
    return idx === -1 ? ORDER_STATUS_PRIORITY.length : idx
  }

  return [...entries]
    .sort(([a], [b]) => {
      const diff = priorityIndex(a) - priorityIndex(b)
      return diff !== 0 ? diff : a.localeCompare(b)
    })
    .map(([status, count]) => ({
      status,
      count,
      percent: Math.round((count / total) * 100),
      tone: ORDER_STATUS_TONES[status] ?? 'neutral',
    }))
}

/** Nối các thuộc tính SKU (màu, dung lượng...) để hiển thị ngắn trong bảng Top SKU. */
export function formatSkuVariantAttributes(attrs: Record<string, unknown> | null): string | null {
  if (!attrs || typeof attrs !== 'object') return null
  const parts = Object.entries(attrs)
    .filter(([, val]) => val !== null && val !== undefined && String(val).trim() !== '')
    .map(([key, val]) => `${key}: ${String(val).trim()}`)
  return parts.length > 0 ? parts.join(' · ') : null
}

/** Shop mới chưa có đơn, doanh thu, Flash Deal, đấu giá hay SKU bán chạy. */
export function isSellerDashboardEmpty(stats: SellerDashboardStats): boolean {
  const { summary, topSkus } = stats
  return (
    summary.totalOrders === 0 &&
    summary.grossRevenue === 0 &&
    summary.flashDealSoldUnits === 0 &&
    summary.successfulAuctionSessions === 0 &&
    topSkus.length === 0
  )
}

/** Map mã sourceType từ BE sang key dịch; mã lạ tự rơi về câu chung theo chiều cộng / trừ điểm. */
export function reputationSourceLabelKey(sourceType: string, delta: number): ReputationReasonKey {
  const normalized = sourceType.trim().toUpperCase()
  const known = KNOWN_REPUTATION_REASON_KEYS[normalized]
  if (known) return known
  if (delta < 0) return 'dashboard.reputationHistory.reasons.UNKNOWN_PENALTY'
  if (delta > 0) return 'dashboard.reputationHistory.reasons.UNKNOWN_REWARD'
  return 'dashboard.reputationHistory.reasons.UNKNOWN_NEUTRAL'
}

export function formatReputationDelta(delta: number): string {
  if (delta > 0) return `+${delta}`
  if (delta < 0) return `−${Math.abs(delta)}`
  return '0'
}

export function reputationDeltaTone(delta: number): 'positive' | 'negative' | 'neutral' {
  if (delta > 0) return 'positive'
  if (delta < 0) return 'negative'
  return 'neutral'
}
