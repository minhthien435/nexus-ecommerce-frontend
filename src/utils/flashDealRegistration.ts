// Flash Deal: seller tự đăng ký SKU, admin duyệt (kế hoạch 23/11). Hàm thuần dùng chung cho trang seller, admin và mock.
import { MIN_FLASH_PRICE } from '@/constants/business'
import i18n from '@/i18n'
import type {
  AdminFlashDealItemStatus,
  AdminFlashDealRegistration,
  FlashDealIneligibleReason,
  FlashDealRegistration,
  FlashDealRegistrationRules,
  FlashDealRegistrationState,
  FlashDealRegistrationStatus,
  SellerFlashDealCampaign,
} from '@/types'
import type { Tone } from './adminAuctions'
import {
  FLASH_DEAL_MIN_DISCOUNT_AMOUNT,
  FLASH_DEAL_MIN_DISCOUNT_PERCENT,
  validateFlashDealItem,
  type FlashDealItemErrors,
} from './adminFlashDeals'
import { isPastDateTimeLocal } from './dateTimeInput'
import { flashDiscountPercent } from './flashDeal'
import { formatVND } from './format'

export const FLASH_DEAL_DEFAULT_MAX_ITEMS_PER_SELLER = 5
export const FLASH_DEAL_MAX_PER_BUYER_LIMIT = 10
export const FLASH_DEAL_MAX_QUOTA = 10_000

// ---- Trạng thái ----

const STATUS_META: Record<FlashDealRegistrationStatus, { label: string; tone: Tone }> = {
  PENDING: { label: 'Waiting for review', tone: 'warn' },
  APPROVED: { label: 'Approved', tone: 'ok' },
  REJECTED: { label: 'Declined', tone: 'bad' },
  WITHDRAWN: { label: 'Withdrawn', tone: 'muted' },
  EXPIRED: { label: 'Expired', tone: 'muted' },
}

export const registrationStatusMeta = (status: FlashDealRegistrationStatus) =>
  STATUS_META[status] ?? { label: status, tone: 'muted' as const }

const STATE_META: Record<FlashDealRegistrationState, { label: string; tone: Tone }> = {
  OPEN: { label: 'Open for registration', tone: 'ok' },
  UPCOMING: { label: 'Registration opens soon', tone: 'warn' },
  CLOSED: { label: 'Registration closed', tone: 'muted' },
}

export const registrationStateMeta = (state: FlashDealRegistrationState) => STATE_META[state]

export interface I18nMessage {
  key: string
  params?: Record<string, string | number>
}

export const registrationStatusI18n = (status: FlashDealRegistrationStatus): { key: string; fallback: string; tone: Tone } => ({
  key: STATUS_META[status] ? `flashDeals.statuses.${status}` : '',
  fallback: status,
  tone: STATUS_META[status]?.tone ?? ('muted' as const),
})

export const registrationStateI18n = (state: FlashDealRegistrationState): { key: string; tone: Tone } => ({
  key: `flashDeals.states.${state}`,
  tone: STATE_META[state].tone,
})

/** Giai đoạn đăng ký theo giờ (BE cũng tính vậy, FE dùng để đổi nhãn đúng lúc mà không phải tải lại) */
export function registrationStateOf(
  rules: Pick<FlashDealRegistrationRules, 'registrationOpensAt' | 'registrationClosesAt'>,
  now = Date.now(),
): FlashDealRegistrationState {
  const opens = rules.registrationOpensAt ? Date.parse(rules.registrationOpensAt) : Number.NaN
  const closes = rules.registrationClosesAt ? Date.parse(rules.registrationClosesAt) : Number.NaN
  if (Number.isNaN(opens) || Number.isNaN(closes) || now >= closes) return 'CLOSED'
  return now < opens ? 'UPCOMING' : 'OPEN'
}

export const hasRegistration = (rules: Partial<FlashDealRegistrationRules>) =>
  Boolean(rules.registrationOpensAt && rules.registrationClosesAt)

const INELIGIBLE_TEXT: Record<FlashDealIneligibleReason, string> = {
  SHOP_NOT_ACTIVE: 'Your shop must be active to join flash sales.',
  LOW_REPUTATION: 'Your shop reputation is below what this flash sale requires.',
  LIMIT_REACHED: 'You have registered the maximum number of SKUs for this flash sale.',
  REGISTRATION_CLOSED: 'Registration for this flash sale is closed.',
}

export function ineligibleReasonText(
  reason: FlashDealIneligibleReason | null,
  campaign?: Pick<SellerFlashDealCampaign, 'minReputation' | 'maxItemsPerSeller' | 'registrationState'>,
): string | null {
  if (!reason) return null
  if (reason === 'LOW_REPUTATION' && campaign?.minReputation != null)
    return `This flash sale needs a shop reputation of ${campaign.minReputation} or more.`
  if (reason === 'LIMIT_REACHED' && campaign) return `You have registered the maximum of ${campaign.maxItemsPerSeller} SKUs.`
  if (reason === 'REGISTRATION_CLOSED' && campaign?.registrationState === 'UPCOMING') return 'Registration has not opened yet.'
  return INELIGIBLE_TEXT[reason] ?? 'You cannot register for this flash sale.'
}

/** Luật của đợt dạng câu ngắn, hiện thành các nhãn trên thẻ đợt */
export function registrationRuleLabels(rules: Pick<FlashDealRegistrationRules, 'minDiscountPercent' | 'minReputation' | 'maxItemsPerSeller'>) {
  const labels = [
    rules.minDiscountPercent != null ? `At least ${rules.minDiscountPercent}% off` : `At least ${FLASH_DEAL_MIN_DISCOUNT_PERCENT}% or 1,000₫ off`,
    `Up to ${rules.maxItemsPerSeller} SKU${rules.maxItemsPerSeller === 1 ? '' : 's'} per shop`,
  ]
  if (rules.minReputation != null) labels.push(`Shop reputation ${rules.minReputation}+`)
  return labels
}

export function ineligibleReasonI18n(
  reason: FlashDealIneligibleReason | null,
  campaign?: Pick<SellerFlashDealCampaign, 'minReputation' | 'maxItemsPerSeller' | 'registrationState'>,
): I18nMessage | null {
  if (!reason) return null
  if (reason === 'LOW_REPUTATION' && campaign?.minReputation != null) {
    return { key: 'flashDeals.ineligible.LOW_REPUTATION_MIN', params: { min: campaign.minReputation } }
  }
  if (reason === 'LIMIT_REACHED' && campaign) {
    return { key: 'flashDeals.ineligible.LIMIT_REACHED_COUNT', params: { max: campaign.maxItemsPerSeller } }
  }
  if (reason === 'REGISTRATION_CLOSED' && campaign?.registrationState === 'UPCOMING') {
    return { key: 'flashDeals.ineligible.REGISTRATION_NOT_OPEN' }
  }
  if (reason in INELIGIBLE_TEXT) {
    return { key: `flashDeals.ineligible.${reason}` }
  }
  return { key: 'flashDeals.ineligible.GENERIC' }
}

export function registrationRuleLabelsI18n(
  rules: Pick<FlashDealRegistrationRules, 'minDiscountPercent' | 'minReputation' | 'maxItemsPerSeller'>,
): I18nMessage[] {
  const labels: I18nMessage[] = [
    rules.minDiscountPercent != null
      ? { key: 'flashDeals.rules.minDiscount', params: { percent: rules.minDiscountPercent } }
      : {
          key: 'flashDeals.rules.defaultDiscount',
          params: { percent: FLASH_DEAL_MIN_DISCOUNT_PERCENT, amount: formatVND(FLASH_DEAL_MIN_DISCOUNT_AMOUNT) },
        },
    { key: 'flashDeals.rules.maxSkus', params: { count: rules.maxItemsPerSeller } },
  ]
  if (rules.minReputation != null) {
    labels.push({ key: 'flashDeals.rules.minReputation', params: { min: rules.minReputation } })
  }
  return labels
}

/** Seller chỉ sửa / rút khi còn chờ duyệt và đợt còn nhận đăng ký */
export const canChangeRegistration = (registration: Pick<FlashDealRegistration, 'status'>, state: FlashDealRegistrationState) =>
  registration.status === 'PENDING' && state === 'OPEN'

/** Admin duyệt / từ chối khi còn chờ duyệt và đợt chưa chạy (BE cho duyệt muộn khi đã quá hạn đăng ký) */
export const canReviewRegistration = (registration: Pick<FlashDealRegistration, 'status'>, campaignStatus: string) =>
  registration.status === 'PENDING' && (campaignStatus === 'DRAFT' || campaignStatus === 'SCHEDULED')

export const variantLabelOf = (attrs: Record<string, string> | null | undefined) =>
  Object.values(attrs ?? {})
    .filter((v) => v && v.trim().toLowerCase() !== 'default')
    .join(' / ')

// ---- Kiểm tra form ----

export interface RegistrationFormErrors extends FlashDealItemErrors {
  skuId?: string
}

/** Luật giá / suất như BE (mục 4 của kế hoạch): luật chung của admin + % giảm tối thiểu riêng của đợt */
export function validateRegistration({
  skuId,
  flashPrice,
  regularPrice,
  quotaQty,
  availableQty,
  maxPerBuyer,
  minDiscountPercent,
}: {
  skuId: string | null
  flashPrice: number
  regularPrice: number
  quotaQty: number
  availableQty: number
  maxPerBuyer: number
  minDiscountPercent: number | null
}): RegistrationFormErrors {
  if (!skuId) return { skuId: 'Choose a product SKU to register.' }
  const errors: RegistrationFormErrors = validateFlashDealItem({ flashPrice, regularPrice, quotaQty, availableQty, maxPerBuyer })
  if (!errors.flashPrice && minDiscountPercent != null && flashDiscountPercent(flashPrice, regularPrice) < minDiscountPercent) {
    errors.flashPrice = `This flash sale needs at least ${minDiscountPercent}% off. Try ${maxFlashPriceFor(regularPrice, minDiscountPercent).toLocaleString('en-US')}₫ or lower.`
  }
  if (!errors.quotaQty && quotaQty > FLASH_DEAL_MAX_QUOTA) errors.quotaQty = `Quota cannot be more than ${FLASH_DEAL_MAX_QUOTA.toLocaleString('en-US')}.`
  if (!errors.maxPerBuyer && maxPerBuyer > FLASH_DEAL_MAX_PER_BUYER_LIMIT)
    errors.maxPerBuyer = `Max per buyer cannot be more than ${FLASH_DEAL_MAX_PER_BUYER_LIMIT}.`
  return errors
}

export interface RegistrationFormErrorsI18n {
  skuId?: I18nMessage
  flashPrice?: I18nMessage
  quotaQty?: I18nMessage
  maxPerBuyer?: I18nMessage
}

/** Phiên bản i18n thuần trả key + params cho dialog đăng ký Flash Deal của seller */
export function validateRegistrationI18n({
  skuId,
  flashPrice,
  regularPrice,
  quotaQty,
  availableQty,
  maxPerBuyer,
  minDiscountPercent,
}: {
  skuId: string | null
  flashPrice: number
  regularPrice: number
  quotaQty: number
  availableQty: number
  maxPerBuyer: number
  minDiscountPercent: number | null
}): RegistrationFormErrorsI18n {
  if (!skuId) return { skuId: { key: 'flashDeals.dialog.validation.skuRequired' } }
  const errors: RegistrationFormErrorsI18n = {}

  if (!Number.isFinite(flashPrice) || flashPrice <= 0) {
    errors.flashPrice = { key: 'flashDeals.dialog.validation.flashPricePositive' }
  } else if (flashPrice < MIN_FLASH_PRICE) {
    errors.flashPrice = { key: 'flashDeals.dialog.validation.flashPriceMin', params: { min: formatVND(MIN_FLASH_PRICE) } }
  } else if (!Number.isFinite(regularPrice) || regularPrice <= 0 || flashPrice >= regularPrice) {
    errors.flashPrice = { key: 'flashDeals.dialog.validation.flashPriceLowerThanRegular' }
  } else {
    const discountAmount = regularPrice - flashPrice
    const discountPct = (discountAmount / regularPrice) * 100
    if (discountAmount < FLASH_DEAL_MIN_DISCOUNT_AMOUNT && discountPct < FLASH_DEAL_MIN_DISCOUNT_PERCENT) {
      errors.flashPrice = {
        key: 'flashDeals.dialog.validation.flashPriceDiscountGeneric',
        params: { pct: FLASH_DEAL_MIN_DISCOUNT_PERCENT, amount: formatVND(FLASH_DEAL_MIN_DISCOUNT_AMOUNT) },
      }
    } else if (minDiscountPercent != null && flashDiscountPercent(flashPrice, regularPrice) < minDiscountPercent) {
      errors.flashPrice = {
        key: 'flashDeals.dialog.validation.flashPriceDiscountCampaign',
        params: { pct: minDiscountPercent, maxPrice: formatVND(maxFlashPriceFor(regularPrice, minDiscountPercent)) },
      }
    }
  }

  if (!Number.isInteger(quotaQty) || quotaQty < 1) {
    errors.quotaQty = { key: 'flashDeals.dialog.validation.quotaMin' }
  } else if (quotaQty > availableQty) {
    errors.quotaQty = { key: 'flashDeals.dialog.validation.quotaGtStock', params: { available: availableQty } }
  } else if (quotaQty > FLASH_DEAL_MAX_QUOTA) {
    errors.quotaQty = { key: 'flashDeals.dialog.validation.quotaMax', params: { max: FLASH_DEAL_MAX_QUOTA.toLocaleString('en-US') } }
  }

  if (!Number.isInteger(maxPerBuyer) || maxPerBuyer < 1) {
    errors.maxPerBuyer = { key: 'flashDeals.dialog.validation.maxPerBuyerMin' }
  } else if (Number.isInteger(quotaQty) && quotaQty >= 1 && maxPerBuyer > quotaQty) {
    errors.maxPerBuyer = { key: 'flashDeals.dialog.validation.maxPerBuyerGtQuota' }
  } else if (maxPerBuyer > FLASH_DEAL_MAX_PER_BUYER_LIMIT) {
    errors.maxPerBuyer = { key: 'flashDeals.dialog.validation.maxPerBuyerMax', params: { max: FLASH_DEAL_MAX_PER_BUYER_LIMIT } }
  }

  return errors
}

/** Giá Flash cao nhất vẫn đạt mức giảm tối thiểu (làm tròn xuống tới 1.000₫) */
export function maxFlashPriceFor(regularPrice: number, minDiscountPercent: number) {
  const max = regularPrice * (1 - minDiscountPercent / 100)
  return Math.max(0, Math.floor(max / 1000) * 1000)
}

export interface RegistrationRulesForm {
  enabled: boolean
  opensAt: string
  closesAt: string
  minDiscountPercent: string
  minReputation: string
  maxItemsPerSeller: string
}

export interface RegistrationRulesErrors {
  opensAt?: string
  closesAt?: string
  minDiscountPercent?: string
  minReputation?: string
  maxItemsPerSeller?: string
}

const wholeIn = (raw: string, min: number, max: number) => {
  const n = Number(raw)
  return raw.trim() !== '' && Number.isInteger(n) && n >= min && n <= max
}

/** Form luật đăng ký của admin: mở < đóng <= giờ bắt đầu đợt; số trong khoảng BE cho */
export function validateRegistrationRules(form: RegistrationRulesForm, startsAt: string, nowMs = Date.now()): RegistrationRulesErrors {
  if (!form.enabled) return {}
  const errors: RegistrationRulesErrors = {}
  const opens = form.opensAt ? new Date(form.opensAt).getTime() : Number.NaN
  const closes = form.closesAt ? new Date(form.closesAt).getTime() : Number.NaN
  const starts = startsAt ? new Date(startsAt).getTime() : Number.NaN
  // Form của Admin: câu báo lỗi lấy từ admin.json flashValidation.* theo ngôn ngữ đang chọn
  const msg = (key: 'opensRequired' | 'closesRequired' | 'closesPast' | 'closesBeforeOpens' | 'closesAfterStart' | 'minDiscountRange' | 'minReputationRange' | 'maxItemsRange') =>
    i18n.t(`flashValidation.${key}`, { ns: 'admin' })
  if (Number.isNaN(opens)) errors.opensAt = msg('opensRequired')
  if (Number.isNaN(closes)) errors.closesAt = msg('closesRequired')
  else if (isPastDateTimeLocal(form.closesAt, nowMs)) errors.closesAt = msg('closesPast')
  else if (!Number.isNaN(opens) && closes <= opens) errors.closesAt = msg('closesBeforeOpens')
  else if (!Number.isNaN(starts) && closes > starts) errors.closesAt = msg('closesAfterStart')
  if (form.minDiscountPercent.trim() !== '' && !wholeIn(form.minDiscountPercent, 5, 90)) errors.minDiscountPercent = msg('minDiscountRange')
  if (form.minReputation.trim() !== '' && !wholeIn(form.minReputation, 0, 100)) errors.minReputation = msg('minReputationRange')
  if (!wholeIn(form.maxItemsPerSeller, 1, 100)) errors.maxItemsPerSeller = msg('maxItemsRange')
  return errors
}

const optionalNumber = (raw: string) => (raw.trim() === '' ? null : Number(raw))

/** Form → field gửi BE. Tắt nhận đăng ký thì gửi null (chỉ khi đợt từng bật, xem FlashDealCampaignDialog) */
export function registrationRulesBody(form: RegistrationRulesForm) {
  if (!form.enabled) return { registrationOpensAt: null, registrationClosesAt: null }
  return {
    registrationOpensAt: new Date(form.opensAt).toISOString(),
    registrationClosesAt: new Date(form.closesAt).toISOString(),
    minDiscountPercent: optionalNumber(form.minDiscountPercent),
    minReputation: optionalNumber(form.minReputation),
    maxItemsPerSeller: Number(form.maxItemsPerSeller),
  }
}

// ---- Response BE → type FE (số có thể là chuỗi numeric) ----

type NumberLike = number | string | null | undefined
const num = (value: NumberLike, fallback = 0) => {
  const n = Number(value)
  return value === null || value === undefined || value === '' || !Number.isFinite(n) ? fallback : n
}
const numOrNull = (value: NumberLike) => (value === null || value === undefined || value === '' ? null : num(value))

export interface RawFlashDealRegistration
  extends Omit<FlashDealRegistration, 'regularPrice' | 'flashPrice' | 'discountPercent' | 'quotaQty' | 'maxPerBuyer' | 'availableQty' | 'item'> {
  regularPrice: NumberLike
  flashPrice: NumberLike
  discountPercent?: NumberLike
  quotaQty: NumberLike
  maxPerBuyer: NumberLike
  availableQty?: NumberLike
  item?: { id: string; status: AdminFlashDealItemStatus; soldQty: NumberLike; quotaQty: NumberLike } | null
}

export function toFlashDealRegistration(raw: RawFlashDealRegistration): FlashDealRegistration {
  const regularPrice = num(raw.regularPrice)
  const flashPrice = num(raw.flashPrice)
  return {
    id: raw.id,
    campaignId: raw.campaignId,
    campaignTitle: raw.campaignTitle ?? '',
    status: raw.status,
    productId: raw.productId,
    productName: raw.productName ?? 'Product',
    productSlug: raw.productSlug ?? '',
    imageUrl: raw.imageUrl ?? null,
    skuId: raw.skuId,
    skuCode: raw.skuCode ?? '',
    variantAttributes: raw.variantAttributes ?? null,
    regularPrice,
    flashPrice,
    discountPercent: raw.discountPercent != null ? num(raw.discountPercent) : flashDiscountPercent(flashPrice, regularPrice),
    quotaQty: num(raw.quotaQty),
    maxPerBuyer: num(raw.maxPerBuyer, 1),
    availableQty: Math.max(0, num(raw.availableQty)),
    rejectReason: raw.rejectReason ?? null,
    reviewedAt: raw.reviewedAt ?? null,
    item: raw.item ? { id: raw.item.id, status: raw.item.status, soldQty: num(raw.item.soldQty), quotaQty: num(raw.item.quotaQty) } : null,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  }
}

export interface RawAdminFlashDealRegistration extends RawFlashDealRegistration {
  seller: { id: string; shopName: string | null; shopSlug?: string | null; reputationScore: NumberLike }
}

export const toAdminFlashDealRegistration = (raw: RawAdminFlashDealRegistration): AdminFlashDealRegistration => ({
  ...toFlashDealRegistration(raw),
  seller: {
    id: raw.seller.id,
    shopName: raw.seller.shopName,
    shopSlug: raw.seller.shopSlug ?? null,
    reputationScore: num(raw.seller.reputationScore),
  },
})

export interface RawRegistrationRules {
  registrationOpensAt?: string | null
  registrationClosesAt?: string | null
  minDiscountPercent?: NumberLike
  minReputation?: NumberLike
  maxItemsPerSeller?: NumberLike
}

export const toRegistrationRules = (raw: RawRegistrationRules): FlashDealRegistrationRules => ({
  registrationOpensAt: raw.registrationOpensAt ?? null,
  registrationClosesAt: raw.registrationClosesAt ?? null,
  minDiscountPercent: numOrNull(raw.minDiscountPercent),
  minReputation: numOrNull(raw.minReputation),
  maxItemsPerSeller: num(raw.maxItemsPerSeller, FLASH_DEAL_DEFAULT_MAX_ITEMS_PER_SELLER),
})
