import { MIN_FLASH_PRICE } from '@/constants/business'
import type { AdminFlashDealSummary, FlashDealCampaignStatus } from '@/types'
import type { Tone } from './adminAuctions'
import { isPastDateTimeLocal } from './dateTimeInput'
import { flashDiscountPercent } from './flashDeal'

export const FLASH_DEAL_MIN_DURATION_MIN = 15
export const FLASH_DEAL_DEFAULT_MAX_PER_BUYER = 2
export const FLASH_DEAL_MIN_DISCOUNT_PERCENT = 5
export const FLASH_DEAL_MIN_DISCOUNT_AMOUNT = 1_000

export type AdminFlashDealTab = 'ACTIVE' | 'SCHEDULED' | 'DRAFT' | 'ENDED' | 'CANCELLED' | 'ALL'

export const ADMIN_FLASH_DEAL_TABS: readonly { value: AdminFlashDealTab; label: string }[] = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'SCHEDULED', label: 'Scheduled' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'ENDED', label: 'Ended' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'ALL', label: 'All' },
]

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

const STATUS_META: Record<FlashDealCampaignStatus, { label: string; tone: Tone }> = {
  ACTIVE: { label: 'Active', tone: 'ok' },
  SCHEDULED: { label: 'Scheduled', tone: 'warn' },
  DRAFT: { label: 'Draft', tone: 'muted' },
  ENDED: { label: 'Ended', tone: 'muted' },
  CANCELLED: { label: 'Cancelled', tone: 'bad' },
}

export function flashDealStatusMeta(status: FlashDealCampaignStatus): { label: string; tone: Tone } {
  return STATUS_META[status] ?? { label: status, tone: 'muted' }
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

/** Format campaign duration like "2h 15m", "45m", or "3h" */
export function formatCampaignDuration(startsAt: string, endsAt: string): string {
  const startMs = Date.parse(startsAt)
  const endMs = Date.parse(endsAt)
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return '—'
  const totalMinutes = Math.round((endMs - startMs) / 60_000)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`
  if (hours > 0) return `${hours}h`
  return `${minutes}m`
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
    errors.title = 'Campaign title must be at least 2 characters.'
  } else if (cleanTitle.length > 150) {
    errors.title = 'Campaign title must be 150 characters or fewer.'
  }

  const startMs = startsAt ? new Date(startsAt).getTime() : Number.NaN
  if (!startsAt || Number.isNaN(startMs)) {
    errors.startsAt = 'Please choose a start time.'
  } else if (!allowPastStart && isPastDateTimeLocal(startsAt, nowMs)) {
    errors.startsAt = 'This time has already passed. Choose a time in the future.'
  }

  const endMs = endsAt ? new Date(endsAt).getTime() : Number.NaN
  if (!endsAt || Number.isNaN(endMs)) {
    errors.endsAt = 'Please choose an end time.'
  } else if (!Number.isNaN(startMs) && endMs - startMs < FLASH_DEAL_MIN_DURATION_MIN * 60_000) {
    errors.endsAt = `End time must be at least ${FLASH_DEAL_MIN_DURATION_MIN} minutes after the start time.`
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
      errors.flashPrice = 'Flash price must be greater than 0.'
    } else if (flashPrice < MIN_FLASH_PRICE) {
      errors.flashPrice = `Flash price must be at least ${MIN_FLASH_PRICE.toLocaleString('en-US')}₫.`
    } else if (!Number.isFinite(regularPrice) || regularPrice <= 0 || flashPrice >= regularPrice) {
      errors.flashPrice = 'Flash price must be lower than the current regular price.'
    } else {
      const discountAmount = regularPrice - flashPrice
      const discountPct = (discountAmount / regularPrice) * 100
      if (discountAmount < FLASH_DEAL_MIN_DISCOUNT_AMOUNT && discountPct < FLASH_DEAL_MIN_DISCOUNT_PERCENT) {
        errors.flashPrice = `Discount must be at least ${FLASH_DEAL_MIN_DISCOUNT_PERCENT}% or ${FLASH_DEAL_MIN_DISCOUNT_AMOUNT.toLocaleString('en-US')}₫.`
      }
    }
  }

  const maxQuota = availableQty + soldQty
  if (!Number.isInteger(quotaQty) || quotaQty < 1) {
    errors.quotaQty = 'Quota must be a whole number of at least 1.'
  } else if (quotaQty < soldQty) {
    errors.quotaQty = `Quota cannot be lower than units already sold (${soldQty}).`
  } else if (quotaQty > maxQuota) {
    errors.quotaQty = `Remaining quota exceeds available stock (${availableQty}).`
  }

  if (!Number.isInteger(maxPerBuyer) || maxPerBuyer < 1) {
    errors.maxPerBuyer = 'Max per buyer must be a whole number of at least 1.'
  } else if (Number.isInteger(quotaQty) && quotaQty >= 1 && maxPerBuyer > quotaQty) {
    errors.maxPerBuyer = 'Max per buyer cannot exceed the item quota.'
  }

  return errors
}

/** Discount percentage for Admin Flash Deal SKU preview */
export const flashDealDiscountPercent = (flashPrice: number, regularPrice: number): number =>
  flashDiscountPercent(flashPrice, regularPrice)
