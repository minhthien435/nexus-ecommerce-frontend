// Thống kê Seller Dashboard (BE-ANL-01 Duy, SellerDashboardController: GET /commerce/seller/dashboard/stats).
import type { SellerDashboardDays, SellerDashboardStats } from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

interface RawSellerDashboardStats {
  period: {
    days: SellerDashboardDays
    startDate: string
    endDate: string
  }
  summary: {
    grossRevenue: number | string
    refundedAmount: number | string
    netRevenue: number | string
    totalOrders: number | string
    successfulOrders: number | string
    cancelledOrders: number | string
    refundedOrders: number | string
    flashDealSoldUnits: number | string
    successfulAuctionSessions: number | string
  }
  orderStatusCounts: Record<string, number | string>
  dailyRevenue: Array<{
    date: string
    revenue: number | string
    orderCount: number | string
  }>
  topSkus: Array<{
    skuId: string
    productId: string
    productName: string
    skuAttributes: Record<string, unknown> | null
    unitsSold: number | string
    revenue: number | string
  }>
}

// Giữ đúng các field BE trả về, chỉ ép các trường numeric về number
export async function getStats(days: SellerDashboardDays = 7): Promise<SellerDashboardStats> {
  const { data } = await http.get<RawSellerDashboardStats>(ENDPOINTS.sellerDashboard.stats, {
    params: { days },
  })

  return {
    period: data.period,
    summary: {
      grossRevenue: Number(data.summary.grossRevenue),
      refundedAmount: Number(data.summary.refundedAmount),
      netRevenue: Number(data.summary.netRevenue),
      totalOrders: Number(data.summary.totalOrders),
      successfulOrders: Number(data.summary.successfulOrders),
      cancelledOrders: Number(data.summary.cancelledOrders),
      refundedOrders: Number(data.summary.refundedOrders),
      flashDealSoldUnits: Number(data.summary.flashDealSoldUnits),
      successfulAuctionSessions: Number(data.summary.successfulAuctionSessions),
    },
    orderStatusCounts: Object.fromEntries(
      Object.entries(data.orderStatusCounts).map(([status, count]) => [status, Number(count)]),
    ),
    dailyRevenue: data.dailyRevenue.map((point) => ({
      date: point.date,
      revenue: Number(point.revenue),
      orderCount: Number(point.orderCount),
    })),
    topSkus: data.topSkus.map((sku) => ({
      skuId: sku.skuId,
      productId: sku.productId,
      productName: sku.productName,
      skuAttributes: sku.skuAttributes,
      unitsSold: Number(sku.unitsSold),
      revenue: Number(sku.revenue),
    })),
  }
}
