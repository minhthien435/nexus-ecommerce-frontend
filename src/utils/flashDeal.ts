import type { FlashDealCampaign, FlashDealItem, FlashDeals, SkuFlashDeal } from '@/types'

// Flash Deal (FE-FD-01): đổi response BE sang type FE và các phép tính hiển thị. BE trả cột numeric của Postgres có
// thể ở dạng chuỗi ("5890000.00"), nên mọi số đều qua Number(); không tự thêm field BE không gửi.

type NumberLike = number | string

export type RawFlashDealItem = Omit<FlashDealItem, 'price' | 'originalPrice' | 'discountPercent' | 'availableQuantity' | 'dealSoldPercent' | 'maxPerBuyer'> & {
  price: NumberLike
  originalPrice: NumberLike | null
  discountPercent: NumberLike
  availableQuantity: NumberLike
  dealSoldPercent: NumberLike
  maxPerBuyer: NumberLike
}

/** GET /flash-deals/active: BE trả { items, endTime, campaign, page, limit, total, totalPages } trong data */
export interface RawFlashDealPage {
  items: RawFlashDealItem[]
  endTime: string | null
  campaign: FlashDealCampaign | null
  page: number
  limit: number
  total: number
  totalPages: number
}

export type RawSkuFlashDeal = { [K in keyof SkuFlashDeal]: K extends 'flashDealItemId' | 'campaignId' | 'endsAt' ? string : NumberLike }

const clampPercent = (value: number) => Math.min(100, Math.max(0, Math.round(value)))

export function toFlashDealItem(raw: RawFlashDealItem): FlashDealItem {
  return {
    ...raw,
    price: Number(raw.price),
    originalPrice: raw.originalPrice == null ? null : Number(raw.originalPrice),
    discountPercent: Number(raw.discountPercent),
    availableQuantity: Math.max(0, Number(raw.availableQuantity)),
    dealSoldPercent: clampPercent(Number(raw.dealSoldPercent)),
    maxPerBuyer: Number(raw.maxPerBuyer),
  }
}

/** Đổi phân trang của BE ({ page, limit, total, totalPages }) sang `meta` như các danh sách khác của FE */
export function toFlashDealPage(raw: RawFlashDealPage): FlashDeals {
  return {
    items: raw.items.map(toFlashDealItem),
    meta: {
      page: raw.page,
      limit: raw.limit,
      totalItems: raw.total,
      totalPages: raw.totalPages,
      hasNextPage: raw.page < raw.totalPages,
      hasPrevPage: raw.page > 1,
    },
    endTime: raw.endTime ?? null,
    campaign: raw.campaign ?? null,
  }
}

/** activeFlashDeal của 1 SKU (chi tiết sản phẩm); không có thì null */
export function toSkuFlashDeal(raw: RawSkuFlashDeal | null | undefined): SkuFlashDeal | null {
  if (!raw) return null
  return {
    flashDealItemId: raw.flashDealItemId,
    campaignId: raw.campaignId,
    flashPrice: Number(raw.flashPrice),
    originalPrice: Number(raw.originalPrice),
    remainingQuota: Math.max(0, Number(raw.remainingQuota)),
    soldPercent: clampPercent(Number(raw.soldPercent)),
    maxPerBuyer: Number(raw.maxPerBuyer),
    endsAt: raw.endsAt,
  }
}

/** Deal còn áp giá Flash: chưa hết giờ và còn suất. Hết thì trang chi tiết quay về giá thường ngay, không cần F5 */
export const isFlashDealLive = (deal: SkuFlashDeal | null | undefined, nowMs = Date.now()): deal is SkuFlashDeal =>
  Boolean(deal && deal.remainingQuota > 0 && Date.parse(deal.endsAt) > nowMs)

/** Số lượng tối đa chọn được: tồn kho, và khi có Flash Deal thì thêm giới hạn mỗi người + suất còn lại */
export const flashDealQuantityCap = (stock: number, deal: SkuFlashDeal | null | undefined) =>
  deal ? Math.max(0, Math.min(stock, deal.maxPerBuyer, deal.remainingQuota)) : Math.max(0, stock)

/** % giảm của giá Flash so với giá gốc (làm tròn) */
export const flashDiscountPercent = (flashPrice: number, originalPrice: number | null | undefined) =>
  originalPrice && originalPrice > flashPrice ? Math.round((1 - flashPrice / originalPrice) * 100) : 0

export type CampaignPhase = 'UPCOMING' | 'LIVE' | 'ENDED'

/** Giai đoạn của 1 đợt theo giờ (đợt bị hủy coi như đã kết thúc) */
export function campaignPhase(campaign: Pick<FlashDealCampaign, 'startsAt' | 'endsAt' | 'status'>, nowMs = Date.now()): CampaignPhase {
  if (campaign.status === 'CANCELLED' || campaign.status === 'ENDED') return 'ENDED'
  if (nowMs < Date.parse(campaign.startsAt)) return 'UPCOMING'
  return nowMs < Date.parse(campaign.endsAt) ? 'LIVE' : 'ENDED'
}

/** Tab mặc định ở /flash-deals: theo slug trên URL, không có thì đợt đang chạy, không có nữa thì đợt đầu tiên */
export function pickCampaign(campaigns: FlashDealCampaign[], slug: string | null | undefined, nowMs = Date.now()) {
  return (
    (slug ? campaigns.find((c) => c.slug === slug) : undefined) ??
    campaigns.find((c) => campaignPhase(c, nowMs) === 'LIVE') ??
    campaigns.at(0) ??
    null
  )
}

/** Giờ bắt đầu của đợt dạng 24h ("12:00") cho tab khung giờ */
export const campaignTimeLabel = (campaign: Pick<FlashDealCampaign, 'startsAt'>) =>
  new Date(campaign.startsAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

/** Số giây còn lại → [giờ, phút, giây] cho đồng hồ 3 ô (giờ có thể > 24) */
export function splitClock(totalSeconds: number): [number, number, number] {
  const seconds = Math.max(0, Math.floor(totalSeconds))
  return [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60]
}

/** Dòng số còn lại dưới thẻ deal */
export function dealStockLabel(availableQuantity: number) {
  if (availableQuantity <= 0) return 'Sold out'
  return availableQuantity <= 10 ? `Only ${availableQuantity} left` : `${availableQuantity} left`
}
