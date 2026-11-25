import type { PageParams, PaginationMeta } from './index'

/** Khoảng ngày thống kê được BE QuerySellerDashboardDto cho phép */
export type SellerDashboardDays = 7 | 30

export interface SellerDashboardPeriod {
  days: SellerDashboardDays
  startDate: string
  endDate: string
}

export interface SellerDashboardSummary {
  grossRevenue: number
  refundedAmount: number
  netRevenue: number
  totalOrders: number
  successfulOrders: number
  cancelledOrders: number
  refundedOrders: number
  flashDealSoldUnits: number
  successfulAuctionSessions: number
}

export interface SellerDashboardDailyPoint {
  date: string
  revenue: number
  orderCount: number
}

export interface SellerDashboardTopSku {
  skuId: string
  productId: string
  productName: string
  skuAttributes: Record<string, unknown> | null
  unitsSold: number
  revenue: number
}

/** Hợp đồng GET /commerce/seller/dashboard/stats (BE-ANL-01, SellerDashboardService.getStats) */
export interface SellerDashboardStats {
  period: SellerDashboardPeriod
  summary: SellerDashboardSummary
  orderStatusCounts: Record<string, number>
  dailyRevenue: SellerDashboardDailyPoint[]
  topSkus: SellerDashboardTopSku[]
}

/** Mã lý do cộng / trừ điểm uy tín shop; giữ nhánh mở cho mã mới từ BE */
export type ShopReputationSourceType =
  | 'ORDER_COMPLETION'
  | 'SHOP_PROFILE_COMPLETION'
  | 'DISPUTE_PENALTY'
  | (string & {})

export interface SellerReputationHistoryItem {
  id: string
  sourceType: ShopReputationSourceType
  referenceId: string
  orderId: string | null
  oldScore: number
  newScore: number
  delta: number
  reason: string | null
  createdAt: string
}

export type SellerReputationHistoryQuery = PageParams

/** Hợp đồng GET /identity/seller/shop/me/reputation-history (BE-ANL-01, SellerShopService.getReputationHistory) */
export interface SellerReputationHistoryResult {
  currentReputationScore: number
  auctionEligibilityThreshold: number
  isAuctionEligible: boolean
  history: SellerReputationHistoryItem[]
  meta: PaginationMeta
}
