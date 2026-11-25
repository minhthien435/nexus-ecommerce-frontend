// Thống kê Seller Dashboard (BE-ANL-01 Duy, SellerDashboardController: GET /commerce/seller/dashboard/stats).
import type { SellerDashboardDays, SellerDashboardStats } from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

interface RawSellerDashboardStats {
  period?: {
    days?: number | string
    startDate?: string
    endDate?: string
  }
  summary?: {
    grossRevenue?: number | string
    refundedAmount?: number | string
    netRevenue?: number | string
    totalOrders?: number | string
    successfulOrders?: number | string
    cancelledOrders?: number | string
    refundedOrders?: number | string
    flashDealSoldUnits?: number | string
    successfulAuctionSessions?: number | string
  }
  orderStatusCounts?: Record<string, number | string>
  dailyRevenue?: Array<{
    date: string
    revenue: number | string
    orderCount: number | string
  }>
  topSkus?: Array<{
    skuId: string
    productId: string
    productName: string
    skuAttributes: Record<string, unknown> | null
    unitsSold: number | string
    revenue: number | string
  }>
}

// Chuẩn hoá toàn bộ số từ BE (numeric có thể về string hoặc number)
export async function getStats(days: SellerDashboardDays = 7): Promise<SellerDashboardStats> {
  const safeDays: SellerDashboardDays = days === 30 ? 30 : 7
  const { data } = await http.get<RawSellerDashboardStats>(ENDPOINTS.sellerDashboard.stats, {
    params: { days: safeDays },
  })

  const rawStatusCounts = data.orderStatusCounts ?? {}
  const orderStatusCounts: Record<string, number> = {}
  for (const [status, count] of Object.entries(rawStatusCounts)) {
    orderStatusCounts[status] = Number(count) || 0
  }

  return {
    period: {
      days: data.period?.days === 30 ? 30 : 7,
      startDate: data.period?.startDate ?? '',
      endDate: data.period?.endDate ?? '',
    },
    summary: {
      grossRevenue: Number(data.summary?.grossRevenue ?? 0),
      refundedAmount: Number(data.summary?.refundedAmount ?? 0),
      netRevenue: Number(data.summary?.netRevenue ?? 0),
      totalOrders: Number(data.summary?.totalOrders ?? 0),
      successfulOrders: Number(data.summary?.successfulOrders ?? 0),
      cancelledOrders: Number(data.summary?.cancelledOrders ?? 0),
      refundedOrders: Number(data.summary?.refundedOrders ?? 0),
      flashDealSoldUnits: Number(data.summary?.flashDealSoldUnits ?? 0),
      successfulAuctionSessions: Number(data.summary?.successfulAuctionSessions ?? 0),
    },
    orderStatusCounts,
    dailyRevenue: Array.isArray(data.dailyRevenue)
      ? data.dailyRevenue.map((point) => ({
          date: point.date,
          revenue: Number(point.revenue ?? 0),
          orderCount: Number(point.orderCount ?? 0),
        }))
      : [],
    topSkus: Array.isArray(data.topSkus)
      ? data.topSkus.map((sku) => ({
          skuId: sku.skuId,
          productId: sku.productId,
          productName: sku.productName,
          skuAttributes: sku.skuAttributes ?? null,
          unitsSold: Number(sku.unitsSold ?? 0),
          revenue: Number(sku.revenue ?? 0),
        }))
      : [],
  }
}
