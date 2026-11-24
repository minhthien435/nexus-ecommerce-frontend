import i18n from '@/i18n'
import type { CartItem, CartItemFlashDeal, ExpectedFlashDeal, FlashDealCampaign, FlashDealItem, FlashDeals, SkuFlashDeal } from '@/types'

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
  const count = availableQuantity
  if (count <= 0) return i18n.t('flash.soldOut', { ns: 'catalog' })
  return i18n.t(count <= 10 ? 'flash.onlyLeft' : 'flash.left', { ns: 'catalog', count })
}

/** % suất Flash Deal đã bán (0..100); quota <= 0 → 0 */
export function dealSoldPercent(soldQty: number, quotaQty: number): number {
  if (!Number.isFinite(soldQty) || !Number.isFinite(quotaQty) || quotaQty <= 0 || soldQty <= 0) return 0
  return clampPercent((soldQty / quotaQty) * 100)
}

export type RawCartItemFlashDeal = {
  [K in keyof CartItemFlashDeal]: K extends 'itemId' | 'endsAt' ? string : NumberLike
}

/** Chuẩn hoá flashDeal trên từng dòng giỏ từ BE (ép kiểu số cho cột numeric) */
export function toCartItemFlashDeal(raw: RawCartItemFlashDeal | null | undefined): CartItemFlashDeal | null {
  if (!raw) return null
  return {
    itemId: raw.itemId,
    flashPrice: Number(raw.flashPrice),
    regularPrice: Number(raw.regularPrice),
    remainingQuota: Math.max(0, Number(raw.remainingQuota)),
    maxPerBuyer: Math.max(0, Number(raw.maxPerBuyer)),
    endsAt: raw.endsAt,
  }
}

/**
 * Giới hạn tối đa nút "+" trong giỏ hàng khi dòng còn Flash Deal đang chạy; hết giờ / không có deal trả null (không chặn).
 * Chỉ dùng để khoá nút tăng quá suất / maxPerBuyer trên UI, không dùng để chặn nút đặt hàng (BE quyết định).
 */
export function cartFlashDealIncreaseMax(flashDeal: CartItemFlashDeal | null | undefined, nowMs = Date.now()): number | null {
  if (!flashDeal || Date.parse(flashDeal.endsAt) <= nowMs) return null
  return Math.max(0, Math.min(flashDeal.maxPerBuyer, flashDeal.remainingQuota))
}

/** Sinh câu cảnh báo cho bản mock giống BE `flashDealWarning` khi giỏ vượt hạn mức hoặc deal hết hạn */
export function cartFlashDealMockWarning(
  quantity: number,
  flashDeal: CartItemFlashDeal | null | undefined,
  nowMs = Date.now(),
): string | null {
  if (!flashDeal) return null
  if (Date.parse(flashDeal.endsAt) <= nowMs) return 'This Flash Deal has ended; regular pricing applies.'
  if (flashDeal.remainingQuota <= 0) return 'This Flash Deal quota has sold out.'
  if (quantity > flashDeal.maxPerBuyer) {
    return `Limit ${flashDeal.maxPerBuyer} per buyer at the Flash Deal price.`
  }
  if (quantity > flashDeal.remainingQuota) {
    return `Only ${flashDeal.remainingQuota} Flash Deal unit(s) remain.`
  }
  return null
}

const CART_FLASH_WARNING_TEXT: Record<string, string> = {
  FLASH_DEAL_LIMIT_EXCEEDED: 'You have reached the per-buyer limit for this Flash Deal; regular pricing applies.',
  FLASH_DEAL_SOLD_OUT: 'Flash Deal quota has sold out; regular pricing applies.',
  FLASH_DEAL_PAUSED: 'This Flash Deal is paused; regular pricing applies.',
  FLASH_DEAL_ENDED: 'This Flash Deal has ended; regular pricing applies.',
  FLASH_DEAL_UPCOMING: 'This Flash Deal has not started yet; regular pricing applies.',
  FLASH_DEAL_AMBIGUOUS: 'Flash Deal is unavailable due to overlapping campaigns; regular pricing applies.',
  FLASH_DEAL_INVALID: 'Flash Deal is unavailable for this item; regular pricing applies.',
  FLASH_DEAL_SIGN_IN_REQUIRED: 'Sign in to apply the Flash Deal price.',
}

/** Đổi flashDealWarningCode của BE (BE-FD-04) sang câu tiếng Anh thân thiện; không có mã thì trả null */
export function cartFlashDealWarningText(warningCode: string | null | undefined, fallbackWarning?: string | null): string | null {
  if (!warningCode) return null
  return CART_FLASH_WARNING_TEXT[warningCode] ?? fallbackWarning ?? 'Flash Deal is unavailable; regular pricing applies.'
}

export type CartFlashWarningKey =
  | 'warnings.FLASH_DEAL_LIMIT_EXCEEDED'
  | 'warnings.FLASH_DEAL_SOLD_OUT'
  | 'warnings.FLASH_DEAL_PAUSED'
  | 'warnings.FLASH_DEAL_ENDED'
  | 'warnings.FLASH_DEAL_UPCOMING'
  | 'warnings.FLASH_DEAL_AMBIGUOUS'
  | 'warnings.FLASH_DEAL_INVALID'
  | 'warnings.FLASH_DEAL_SIGN_IN_REQUIRED'
  | 'warnings.FLASH_DEAL_UNAVAILABLE'
  | 'warnings.mockEnded'
  | 'warnings.mockSoldOut'
  | 'warnings.mockLimitPerBuyer'
  | 'warnings.mockRemainingQuota'

export type CartFlashWarningSimpleKey = Exclude<
  CartFlashWarningKey,
  'warnings.mockLimitPerBuyer' | 'warnings.mockRemainingQuota'
>

export type CartFlashWarningI18n =
  | { key: CartFlashWarningSimpleKey }
  | { key: 'warnings.mockLimitPerBuyer'; params: { max: number } }
  | { key: 'warnings.mockRemainingQuota'; params: { count: number } }

const CART_FLASH_WARNING_I18N_KEY: Record<string, CartFlashWarningSimpleKey> = {
  FLASH_DEAL_LIMIT_EXCEEDED: 'warnings.FLASH_DEAL_LIMIT_EXCEEDED',
  FLASH_DEAL_SOLD_OUT: 'warnings.FLASH_DEAL_SOLD_OUT',
  FLASH_DEAL_PAUSED: 'warnings.FLASH_DEAL_PAUSED',
  FLASH_DEAL_ENDED: 'warnings.FLASH_DEAL_ENDED',
  FLASH_DEAL_UPCOMING: 'warnings.FLASH_DEAL_UPCOMING',
  FLASH_DEAL_AMBIGUOUS: 'warnings.FLASH_DEAL_AMBIGUOUS',
  FLASH_DEAL_INVALID: 'warnings.FLASH_DEAL_INVALID',
  FLASH_DEAL_SIGN_IN_REQUIRED: 'warnings.FLASH_DEAL_SIGN_IN_REQUIRED',
}

/** Trả key dịch trong namespace `cart` cho cảnh báo Flash Deal trên dòng giỏ (cả BE thật lẫn mock) */
export function cartFlashDealWarningI18n(
  item: Pick<CartItem, 'quantity' | 'flashDeal' | 'flashDealWarning' | 'flashDealWarningCode'>,
  nowMs = Date.now(),
): CartFlashWarningI18n | null {
  if (item.flashDealWarningCode) {
    const mapped = CART_FLASH_WARNING_I18N_KEY[item.flashDealWarningCode]
    if (mapped) return { key: mapped }
    return item.flashDealWarning ? null : { key: 'warnings.FLASH_DEAL_UNAVAILABLE' }
  }
  if (!item.flashDealWarning) return null
  const deal = item.flashDeal
  if (deal) {
    if (Date.parse(deal.endsAt) <= nowMs) return { key: 'warnings.mockEnded' }
    if (deal.remainingQuota <= 0) return { key: 'warnings.mockSoldOut' }
    if (item.quantity > deal.maxPerBuyer) return { key: 'warnings.mockLimitPerBuyer', params: { max: deal.maxPerBuyer } }
    if (item.quantity > deal.remainingQuota) return { key: 'warnings.mockRemainingQuota', params: { count: deal.remainingQuota } }
  }
  for (const [code, text] of Object.entries(CART_FLASH_WARNING_TEXT)) {
    if (item.flashDealWarning === text) return { key: CART_FLASH_WARNING_I18N_KEY[code] }
  }
  return null
}

/** Tạo danh sách expectedFlashDeals cho POST /commerce/orders/checkout (BE-FD-04) để BE chặn fallback ngầm sang giá thường */
export function buildExpectedFlashDeals(items: readonly Pick<CartItem, 'id' | 'flashDeal'>[]): ExpectedFlashDeal[] {
  const expectations: ExpectedFlashDeal[] = []
  for (const item of items) {
    if (!item.id || !item.flashDeal?.itemId || !Number.isFinite(item.flashDeal.flashPrice)) continue
    expectations.push({
      cartItemId: item.id,
      flashDealItemId: item.flashDeal.itemId,
      expectedUnitPrice: item.flashDeal.flashPrice.toFixed(2),
    })
  }
  return expectations
}
