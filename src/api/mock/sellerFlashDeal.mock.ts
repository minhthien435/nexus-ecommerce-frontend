// Seller tự đăng ký SKU vào Flash Deal, bản mock (cùng dạng sellerFlashDeal.api.ts). Dùng chung kho đợt và đăng ký với
// adminFlashDeals.mock.ts, nên seller gửi xong thì admin thấy ngay trong tab chờ duyệt và ngược lại.
// Luật theo mục 4 của kế hoạch D:\Ki_6\THUC_TAP\ke-hoach-flash-deal-seller-dang-ky-2026-11-23.md
import type {
  FlashDealEligibleSku,
  FlashDealEligibleSkuQuery,
  FlashDealIneligibleReason,
  FlashDealRegistration,
  FlashDealRegistrationBody,
  Paginated,
  SellerFlashDealCampaign,
  SellerFlashDealCampaignDetail,
  SellerFlashDealQuery,
  UpdateFlashDealRegistrationBody,
} from '@/types'
import { MIN_FLASH_PRICE } from '@/constants/business'
import { FLASH_DEAL_MIN_DISCOUNT_AMOUNT, FLASH_DEAL_MIN_DISCOUNT_PERCENT } from '@/utils/adminFlashDeals'
import { flashDiscountPercent } from '@/utils/flashDeal'
import { FLASH_DEAL_MAX_PER_BUYER_LIMIT, FLASH_DEAL_MAX_QUOTA, registrationStateOf } from '@/utils/flashDealRegistration'
import { ApiError } from '../client/errors'
import {
  ensureFlashDealStore,
  flashRegularPriceOf,
  nextRegistrationId,
  registrationCountsOf,
  registrationStore,
  toRegistrationView,
  type CampaignRecord,
  type RegistrationRecord,
} from './adminFlashDeals.mock'
import { findSkuById, normalizeText, toProductDetail, visibleProducts } from './catalogData'
import { paginate } from './query'
import { currentUser } from './session'
import { shopOfSeller } from './shopData'
import { mockDelay } from './store'

const fail = (statusCode: number, errorCode: string, message: string) => new ApiError({ statusCode, errorCode, message })

async function me() {
  const user = await currentUser()
  if (!user.roles.includes('SELLER')) throw fail(403, 'FORBIDDEN', 'You do not have permission to do this.')
  return { sellerId: user.id, shop: shopOfSeller(user.id) ?? null }
}

type Me = Awaited<ReturnType<typeof me>>

/** Seller chỉ thấy đợt có nhận đăng ký, đã lên lịch / đang chạy và chưa kết thúc */
const visibleToSellers = (record: CampaignRecord, now = Date.now()) =>
  Boolean(record.registrationOpensAt && record.registrationClosesAt) &&
  (record.status === 'SCHEDULED' || record.status === 'ACTIVE') &&
  Date.parse(record.endsAt) > now

const activeOf = (campaignId: string, sellerId: string) =>
  registrationStore().filter((r) => r.campaignId === campaignId && r.sellerId === sellerId && (r.status === 'PENDING' || r.status === 'APPROVED'))

function ineligibleReasonOf(record: CampaignRecord, who: Me): FlashDealIneligibleReason | null {
  if (registrationStateOf(record) !== 'OPEN' || record.status !== 'SCHEDULED') return 'REGISTRATION_CLOSED'
  if (!who.shop || who.shop.status !== 'ACTIVE') return 'SHOP_NOT_ACTIVE'
  if (record.minReputation != null && who.shop.reputationScore < record.minReputation) return 'LOW_REPUTATION'
  if (activeOf(record.id, who.sellerId).length >= record.maxItemsPerSeller) return 'LIMIT_REACHED'
  return null
}

function toCampaign(record: CampaignRecord, who: Me): SellerFlashDealCampaign {
  const reason = ineligibleReasonOf(record, who)
  return {
    id: record.id,
    title: record.title,
    slug: record.slug,
    status: record.status,
    startsAt: record.startsAt,
    endsAt: record.endsAt,
    registrationOpensAt: record.registrationOpensAt,
    registrationClosesAt: record.registrationClosesAt,
    minDiscountPercent: record.minDiscountPercent,
    minReputation: record.minReputation,
    maxItemsPerSeller: record.maxItemsPerSeller,
    registrationState: registrationStateOf(record),
    myRegistrations: registrationCountsOf(record.id, who.sellerId),
    canRegister: reason === null,
    ineligibleReason: reason,
  }
}

async function findVisible(campaignId: string) {
  const records = await ensureFlashDealStore()
  const record = records.find((r) => r.id === campaignId || r.slug === campaignId)
  if (!record || !visibleToSellers(record)) throw fail(404, 'FLASH_DEAL_CAMPAIGN_NOT_FOUND', 'Flash deal campaign not found')
  return record
}

export async function listSellerFlashDealCampaigns({ page = 1, limit = 10, state }: SellerFlashDealQuery = {}): Promise<Paginated<SellerFlashDealCampaign>> {
  await mockDelay()
  const who = await me()
  const records = await ensureFlashDealStore()
  const rows = records
    .filter((r) => visibleToSellers(r) && (!state || registrationStateOf(r) === state))
    // Hạn đăng ký gần nhất lên trước
    .sort((a, b) => Date.parse(a.registrationClosesAt!) - Date.parse(b.registrationClosesAt!))
    .map((r) => toCampaign(r, who))
  return paginate(rows, { page, limit: Math.min(50, Math.max(1, limit)) })
}

export async function getSellerFlashDealCampaign(id: string): Promise<SellerFlashDealCampaignDetail> {
  await mockDelay()
  const who = await me()
  const record = await findVisible(id)
  const mine = registrationStore()
    .filter((r) => r.campaignId === record.id && r.sellerId === who.sellerId)
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  return { ...toCampaign(record, who), registrations: await Promise.all(mine.map((r) => toRegistrationView(r, record))) }
}

/** SKU của shop còn hàng, chưa có trong đợt (item hoặc đăng ký đang chờ / đã duyệt), mỗi sản phẩm 1 SKU */
export async function listEligibleFlashDealSkus(
  campaignId: string,
  { page = 1, limit = 10, q }: FlashDealEligibleSkuQuery = {},
): Promise<Paginated<FlashDealEligibleSku>> {
  await mockDelay()
  const who = await me()
  const record = await findVisible(campaignId)
  if (!who.shop) return paginate([], { page, limit })
  const takenProducts = new Set([
    ...record.items.filter((i) => i.status !== 'CANCELLED').map((i) => i.productId),
    ...registrationStore()
      .filter((r) => r.campaignId === record.id && (r.status === 'PENDING' || r.status === 'APPROVED'))
      .map((r) => r.productId),
  ])
  const needle = normalizeText(q ?? '').trim()
  const rows: FlashDealEligibleSku[] = []
  for (const product of await visibleProducts()) {
    if (product.seller.id !== who.shop.productSellerId || takenProducts.has(product.id)) continue
    for (const sku of toProductDetail(product).skus) {
      if (sku.availableQuantity <= 0) continue
      if (needle && !normalizeText(`${product.name} ${sku.skuCode}`).includes(needle)) continue
      rows.push({
        productId: product.id,
        productName: product.name,
        imageUrl: sku.imageUrl || product.imageUrl || null,
        skuId: sku.id,
        skuCode: sku.skuCode,
        variantAttributes: sku.attributes ?? null,
        price: flashRegularPriceOf(sku),
        availableQty: sku.availableQuantity,
      })
    }
  }
  return paginate(rows, { page, limit: Math.min(50, Math.max(1, limit)) })
}

/** Giá / suất / giới hạn: luật chung (5% hoặc 1.000₫) + % giảm tối thiểu riêng của đợt */
function checkOffer(record: CampaignRecord, regularPrice: number, availableQty: number, offer: Omit<FlashDealRegistrationBody, 'skuId'>) {
  const { flashPrice, quotaQty, maxPerBuyer } = offer
  if (!Number.isFinite(flashPrice) || flashPrice <= 0 || flashPrice >= regularPrice) {
    throw fail(400, 'INVALID_FLASH_DEAL_PRICE', 'Flash price must be greater than 0 and lower than regular price')
  }
  if (flashPrice < MIN_FLASH_PRICE) throw fail(400, 'BAD_REQUEST', `flashPrice must not be less than ${MIN_FLASH_PRICE}`)
  const off = regularPrice - flashPrice
  if (off < FLASH_DEAL_MIN_DISCOUNT_AMOUNT && (off / regularPrice) * 100 < FLASH_DEAL_MIN_DISCOUNT_PERCENT) {
    throw fail(400, 'INVALID_FLASH_DEAL_PRICE', `Flash deal discount must be at least ${FLASH_DEAL_MIN_DISCOUNT_PERCENT}% or 1,000 VND`)
  }
  if (record.minDiscountPercent != null && flashDiscountPercent(flashPrice, regularPrice) < record.minDiscountPercent) {
    throw fail(400, 'INVALID_FLASH_DEAL_PRICE', `This campaign requires at least ${record.minDiscountPercent}% off`)
  }
  if (!Number.isInteger(quotaQty) || quotaQty < 1 || quotaQty > FLASH_DEAL_MAX_QUOTA || !Number.isInteger(maxPerBuyer) || maxPerBuyer < 1 || maxPerBuyer > FLASH_DEAL_MAX_PER_BUYER_LIMIT) {
    throw fail(400, 'BAD_REQUEST', 'Quota or max per buyer is out of range.')
  }
  if (quotaQty > availableQty) throw fail(409, 'INSUFFICIENT_STOCK', `Quota (${quotaQty}) exceeds available inventory (${availableQty})`)
}

function assertOpen(record: CampaignRecord) {
  if (record.status !== 'SCHEDULED' || registrationStateOf(record) !== 'OPEN') {
    throw fail(409, 'FLASH_DEAL_REGISTRATION_CLOSED', 'Registration for this flash deal campaign is closed')
  }
}

export async function createFlashDealRegistration(campaignId: string, body: FlashDealRegistrationBody): Promise<FlashDealRegistration> {
  await mockDelay()
  const who = await me()
  const record = await findVisible(campaignId)
  assertOpen(record)
  if (!who.shop || who.shop.status !== 'ACTIVE') throw fail(403, 'FLASH_DEAL_SELLER_NOT_ELIGIBLE', 'Your shop must be active to join flash deals')
  if (record.minReputation != null && who.shop.reputationScore < record.minReputation) {
    throw fail(403, 'FLASH_DEAL_SELLER_NOT_ELIGIBLE', 'Your shop reputation is below the campaign requirement')
  }

  const match = await findSkuById(body.skuId)
  if (!match || match.product.seller.id !== who.shop.productSellerId) throw fail(404, 'FLASH_DEAL_SKU_NOT_OWNED', 'SKU not found in your shop')
  if (match.product.status !== 'ACTIVE') throw fail(400, 'PRODUCT_NOT_ACTIVE', 'Product and SKU must be active and not deleted')

  const regularPrice = flashRegularPriceOf(match.sku)
  checkOffer(record, regularPrice, match.sku.availableQuantity, body)

  const mine = activeOf(record.id, who.sellerId)
  if (mine.length >= record.maxItemsPerSeller) {
    throw fail(409, 'FLASH_DEAL_REGISTRATION_LIMIT', `You can register up to ${record.maxItemsPerSeller} SKUs for this campaign`)
  }
  const activeRegs = registrationStore().filter((r) => r.campaignId === record.id && (r.status === 'PENDING' || r.status === 'APPROVED'))
  const liveItems = record.items.filter((i) => i.status !== 'CANCELLED')
  if (activeRegs.some((r) => r.skuId === body.skuId) || liveItems.some((i) => i.skuId === body.skuId)) {
    throw fail(409, 'FLASH_DEAL_ITEM_DUPLICATE', 'SKU already exists in this flash deal campaign')
  }
  if (activeRegs.some((r) => r.productId === match.product.id) || liveItems.some((i) => i.productId === match.product.id)) {
    throw fail(409, 'FLASH_DEAL_PRODUCT_DUPLICATE', 'Another SKU of this product is already included in this flash deal campaign')
  }

  const nowIso = new Date().toISOString()
  const reg: RegistrationRecord = {
    id: nextRegistrationId(),
    campaignId: record.id,
    sellerId: who.sellerId,
    status: 'PENDING',
    productId: match.product.id,
    productName: match.product.name,
    productSlug: match.product.slug,
    imageUrl: match.sku.imageUrl || match.product.imageUrl || null,
    skuId: match.sku.id,
    skuCode: match.sku.skuCode,
    variantAttributes: match.sku.attributes ?? null,
    regularPrice,
    flashPrice: body.flashPrice,
    discountPercent: flashDiscountPercent(body.flashPrice, regularPrice),
    quotaQty: body.quotaQty,
    maxPerBuyer: body.maxPerBuyer,
    rejectReason: null,
    reviewedAt: null,
    itemId: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  }
  registrationStore().push(reg)
  return toRegistrationView(reg, record)
}

async function findMine(registrationId: string) {
  const who = await me()
  const records = await ensureFlashDealStore()
  const reg = registrationStore().find((r) => r.id === registrationId && r.sellerId === who.sellerId)
  if (!reg) throw fail(404, 'FLASH_DEAL_REGISTRATION_NOT_FOUND', 'Flash deal registration not found')
  const record = records.find((r) => r.id === reg.campaignId)!
  if (reg.status !== 'PENDING' || record.status !== 'SCHEDULED' || registrationStateOf(record) !== 'OPEN') {
    throw fail(409, 'FLASH_DEAL_REGISTRATION_NOT_EDITABLE', 'Only pending registrations can be changed while registration is open')
  }
  return { reg, record }
}

export async function updateFlashDealRegistration(id: string, body: UpdateFlashDealRegistrationBody): Promise<FlashDealRegistration> {
  await mockDelay()
  const { reg, record } = await findMine(id)
  const match = await findSkuById(reg.skuId)
  const next = {
    flashPrice: body.flashPrice ?? reg.flashPrice,
    quotaQty: body.quotaQty ?? reg.quotaQty,
    maxPerBuyer: body.maxPerBuyer ?? reg.maxPerBuyer,
  }
  checkOffer(record, reg.regularPrice, match?.sku.availableQuantity ?? 0, next)
  Object.assign(reg, next, { discountPercent: flashDiscountPercent(next.flashPrice, reg.regularPrice), updatedAt: new Date().toISOString() })
  return toRegistrationView(reg, record)
}

export async function withdrawFlashDealRegistration(id: string): Promise<FlashDealRegistration> {
  await mockDelay()
  const { reg, record } = await findMine(id)
  Object.assign(reg, { status: 'WITHDRAWN', updatedAt: new Date().toISOString() })
  return toRegistrationView(reg, record)
}
