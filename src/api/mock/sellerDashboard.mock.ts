// Mock cho Seller Dashboard (khớp cấu trúc BE-ANL-01 SellerDashboardStats).
import type { Product, SellerDashboardDays, SellerDashboardStats, SellerDashboardTopSku } from '@/types'
import seedProducts from './seed/products.json'
import { mockDelay } from './store'

const products = seedProducts as Product[]

// Chuỗi ngày YYYY-MM-DD theo múi giờ Việt Nam (giống BE en-CA + Asia/Ho_Chi_Minh)
function buildDateKeys(days: SellerDashboardDays): string[] {
  const now = new Date()
  const keys: string[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86_400_000)
    keys.push(d.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }))
  }
  return keys
}

export async function getStats(days: SellerDashboardDays = 7): Promise<SellerDashboardStats> {
  await mockDelay()
  const safeDays: SellerDashboardDays = days === 30 ? 30 : 7
  const dateKeys = buildDateKeys(safeDays)

  const dailyRevenue = dateKeys.map((date, idx) => {
    // Tạo biến động tự nhiên giữa các ngày (có ngày thấp/0 để thấy biểu đồ rõ)
    const orderCount = idx % 5 === 0 ? 0 : 1 + ((idx * 3) % 4)
    const revenue = orderCount === 0 ? 0 : orderCount * (320_000 + ((idx % 4) * 145_000))
    return { date, revenue, orderCount }
  })

  const grossRevenue = dailyRevenue.reduce((sum, p) => sum + p.revenue, 0)
  const refundedAmount = safeDays === 30 ? 640_000 : 180_000
  const netRevenue = Math.max(0, grossRevenue - refundedAmount)
  const successfulOrders = dailyRevenue.reduce((sum, p) => sum + p.orderCount, 0)
  const cancelledOrders = safeDays === 30 ? 3 : 1
  const refundedOrders = safeDays === 30 ? 2 : 1
  const pendingOrders = safeDays === 30 ? 2 : 1

  const orderStatusCounts: Record<string, number> = {
    PAID: Math.max(1, Math.floor(successfulOrders * 0.2)),
    PROCESSING: Math.max(1, Math.floor(successfulOrders * 0.2)),
    SHIPPED: Math.max(1, Math.floor(successfulOrders * 0.25)),
    DELIVERED: Math.max(0, Math.floor(successfulOrders * 0.15)),
    COMPLETED: Math.max(
      1,
      successfulOrders -
        Math.max(1, Math.floor(successfulOrders * 0.2)) -
        Math.max(1, Math.floor(successfulOrders * 0.2)) -
        Math.max(1, Math.floor(successfulOrders * 0.25)) -
        Math.max(0, Math.floor(successfulOrders * 0.15)),
    ),
    PENDING_PAYMENT: pendingOrders,
    CANCELLED: cancelledOrders,
    REFUNDED: refundedOrders,
  }

  const totalOrders = Object.values(orderStatusCounts).reduce((sum, n) => sum + n, 0)

  const topSkus: SellerDashboardTopSku[] = products.slice(0, 5).map((p, index) => {
    const unitsSold = (safeDays === 30 ? 18 : 6) - index
    return {
      skuId: p.defaultSkuId || `sku-${p.id}`,
      productId: p.id,
      productName: p.name,
      skuAttributes: index % 2 === 0 ? { variant: 'Standard' } : { color: 'Classic' },
      unitsSold,
      revenue: unitsSold * p.price,
    }
  })

  return {
    period: {
      days: safeDays,
      startDate: dateKeys[0],
      endDate: dateKeys[dateKeys.length - 1],
    },
    summary: {
      grossRevenue,
      refundedAmount,
      netRevenue,
      totalOrders,
      successfulOrders,
      cancelledOrders,
      refundedOrders,
      flashDealSoldUnits: safeDays === 30 ? 28 : 9,
      successfulAuctionSessions: safeDays === 30 ? 4 : 2,
    },
    orderStatusCounts,
    dailyRevenue,
    topSkus,
  }
}
