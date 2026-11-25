import { MIN_FLASH_PRICE } from '@/constants/business'
import i18n from '@/i18n'
import type { AdminFlashDealSummary, FlashDealCampaignStatus } from '@/types'
import type { Tone } from './adminAuctions'
import { isPastDateTimeLocal } from './dateTimeInput'
import { flashDiscountPercent } from './flashDeal'
import { currentIntlLocale } from './format'

// Chữ hiển thị lấy từ admin.json lúc gọi hàm, nên đổi EN / VI là nhãn và câu báo lỗi đổi theo
const tr = (key: string, params?: Record<string, string | number>) => i18n.t(key as 'console', { ns: 'admin', ...params })
const num = (n: number) => n.toLocaleString(currentIntlLocale())

export const FLASH_DEAL_MIN_DURATION_MIN = 15
export const FLASH_DEAL_DEFAULT_MAX_PER_BUYER = 2
export const FLASH_DEAL_MIN_DISCOUNT_PERCENT = 5
export const FLASH_DEAL_MIN_DISCOUNT_AMOUNT = 1_000

export type AdminFlashDealTab = 'ACTIVE' | 'SCHEDULED' | 'DRAFT' | 'ENDED' | 'CANCELLED' | 'ALL'

export const ADMIN_FLASH_DEAL_TABS: readonly { value: AdminFlashDealTab }[] = [
  { value: 'ACTIVE' },
  { value: 'SCHEDULED' },
  { value: 'DRAFT' },
  { value: 'ENDED' },
  { value: 'CANCELLED' },
  { value: 'ALL' },
]

export const adminFlashDealTabLabel = (tab: AdminFlashDealTab) => tr(`flashStatus.${tab}`)

export const isAdminFlashDealTab = (value: string | null): value is AdminFlashDealTab =>
  ADMIN_FLASH_DEAL_TABS.some((t) => t.value === value)

export function adminFlashDealTabCount(summary: AdminFlashDealSummary | undefined, tab: AdminFlashDealTab): number | null {
  if (!summary) return null
  if (tab === 'ACTIVE') return summary.activeCount
  if (tab === 'SCHEDULED') return summary.scheduledCount
  if (tab === 'DRAFT') return summary.draftCount ?? null
  if (tab === 'ENDED') return summary.endedCount
  if (tab === 'CANCELLED') return summary.cancelledCount ?? null
  return null
}

const STATUS_TONE: Record<FlashDealCampaignStatus, Tone> = {
  ACTIVE: 'ok',
  SCHEDULED: 'warn',
  DRAFT: 'muted',
  ENDED: 'muted',
  CANCELLED: 'bad',
}

export function flashDealStatusMeta(status: FlashDealCampaignStatus): { label: string; tone: Tone } {
  return status in STATUS_TONE ? { label: tr(`flashStatus.${status}`), tone: STATUS_TONE[status] } : { label: status, tone: 'muted' }
}

export const canEditCampaign = (status: FlashDealCampaignStatus) =>
  status === 'DRAFT' || status === 'SCHEDULED' || status === 'ACTIVE'

/** BE chỉ cho đổi giá Flash khi đợt chưa ACTIVE */
export const canEditFlashPrice = (status: FlashDealCampaignStatus) =>
  status === 'DRAFT' || status === 'SCHEDULED'

export const canManageCampaignItems = (status: FlashDealCampaignStatus) =>
  status === 'DRAFT' || status === 'SCHEDULED' || status === 'ACTIVE'

export const canCancelCampaign = (status: FlashDealCampaignStatus) =>
  status === 'DRAFT' || status === 'SCHEDULED' || status === 'ACTIVE'

/** Thời lượng đợt: "2h 15m" / "2 giờ 15 phút", "45m", "3h" theo ngôn ngữ */
export function formatCampaignDuration(startsAt: string, endsAt: string): string {
  const startMs = Date.parse(startsAt)
  const endMs = Date.parse(endsAt)
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return '—'
  const totalMinutes = Math.round((endMs - startMs) / 60_000)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours > 0 && minutes > 0) return tr('duration.hm', { h: hours, m: minutes })
  if (hours > 0) return tr('duration.h', { h: hours })
  return tr('duration.m', { m: minutes })
}

export interface CampaignScheduleErrors {
  title?: string
  startsAt?: string
  endsAt?: string
}

/** Validate campaign title, non-past start time (mentor M2), and minimum 15-minute duration */
export function validateCampaignSchedule({
  title,
  startsAt,
  endsAt,
  allowPastStart = false,
  nowMs = Date.now(),
}: {
  title: string
  startsAt: string
  endsAt: string
  allowPastStart?: boolean
  nowMs?: number
}): CampaignScheduleErrors {
  const errors: CampaignScheduleErrors = {}
  const cleanTitle = title.trim()
  if (cleanTitle.length < 2) {
    errors.title = tr('flashValidation.titleMin')
  } else if (cleanTitle.length > 150) {
    errors.title = tr('flashValidation.titleMax')
  }

  const startMs = startsAt ? new Date(startsAt).getTime() : Number.NaN
  if (!startsAt || Number.isNaN(startMs)) {
    errors.startsAt = tr('flashValidation.startRequired')
  } else if (!allowPastStart && isPastDateTimeLocal(startsAt, nowMs)) {
    errors.startsAt = tr('flashValidation.startPast')
  }

  const endMs = endsAt ? new Date(endsAt).getTime() : Number.NaN
  if (!endsAt || Number.isNaN(endMs)) {
    errors.endsAt = tr('flashValidation.endRequired')
  } else if (!Number.isNaN(startMs) && endMs - startMs < FLASH_DEAL_MIN_DURATION_MIN * 60_000) {
    errors.endsAt = tr('flashValidation.endTooSoon', { min: FLASH_DEAL_MIN_DURATION_MIN })
  }

  return errors
}

export interface FlashDealItemErrors {
  flashPrice?: string
  quotaQty?: string
  maxPerBuyer?: string
}

/**
 * Validate SKU flash price (lower than regularPrice and >= 5% or 1,000₫ off),
 * quota (soldQty <= quotaQty <= availableQty + soldQty), and maxPerBuyer.
 */
export function validateFlashDealItem({
  flashPrice,
  regularPrice,
  quotaQty,
  availableQty,
  maxPerBuyer,
  soldQty = 0,
  checkPrice = true,
}: {
  flashPrice: number
  regularPrice: number
  quotaQty: number
  availableQty: number
  maxPerBuyer: number
  soldQty?: number
  checkPrice?: boolean
}): FlashDealItemErrors {
  const errors: FlashDealItemErrors = {}

  if (checkPrice) {
    if (!Number.isFinite(flashPrice) || flashPrice <= 0) {
      errors.flashPrice = tr('flashValidation.pricePositive')
    } else if (flashPrice < MIN_FLASH_PRICE) {
      errors.flashPrice = tr('flashValidation.priceMin', { min: num(MIN_FLASH_PRICE) })
    } else if (!Number.isFinite(regularPrice) || regularPrice <= 0 || flashPrice >= regularPrice) {
      errors.flashPrice = tr('flashValidation.priceBelowRegular')
    } else {
      const discountAmount = regularPrice - flashPrice
      const discountPct = (discountAmount / regularPrice) * 100
      if (discountAmount < FLASH_DEAL_MIN_DISCOUNT_AMOUNT && discountPct < FLASH_DEAL_MIN_DISCOUNT_PERCENT) {
        errors.flashPrice = tr('flashValidation.discountMin', { pct: FLASH_DEAL_MIN_DISCOUNT_PERCENT, amount: num(FLASH_DEAL_MIN_DISCOUNT_AMOUNT) })
      }
    }
  }

  const maxQuota = availableQty + soldQty
  if (!Number.isInteger(quotaQty) || quotaQty < 1) {
    errors.quotaQty = tr('flashValidation.quotaMin')
  } else if (quotaQty < soldQty) {
    errors.quotaQty = tr('flashValidation.quotaBelowSold', { sold: soldQty })
  } else if (quotaQty > maxQuota) {
    errors.quotaQty = tr('flashValidation.quotaOverStock', { available: availableQty })
  }

  if (!Number.isInteger(maxPerBuyer) || maxPerBuyer < 1) {
    errors.maxPerBuyer = tr('flashValidation.maxPerBuyerMin')
  } else if (Number.isInteger(quotaQty) && quotaQty >= 1 && maxPerBuyer > quotaQty) {
    errors.maxPerBuyer = tr('flashValidation.maxPerBuyerOverQuota')
  }

  return errors
}

/** Discount percentage for Admin Flash Deal SKU preview */
export const flashDealDiscountPercent = (flashPrice: number, regularPrice: number): number =>
  flashDiscountPercent(flashPrice, regularPrice)
