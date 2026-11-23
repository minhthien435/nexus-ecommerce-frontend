// Mock Admin Flash Deals (FE-FD-03): đồng bộ 100% luật BE-FD-03 (admin-flash-deal.controller / flash-deal-admin.service).
import type {
  AdminFlashDealCampaign,
  AdminFlashDealCampaignBody,
  AdminFlashDealCampaignDetail,
  AdminFlashDealItem,
  AdminFlashDealItemBody,
  AdminFlashDealPage,
  AdminFlashDealQuery,
  AdminFlashDealRegistration,
  AdminFlashDealRegistrationQuery,
  AdminFlashDealSummary,
  FlashDealCampaignStatus,
  FlashDealInviteResult,
  FlashDealRegistration,
  FlashDealRegistrationCounts,
  FlashDealRegistrationRules,
  Paginated,
  Product,
  RemoveAdminFlashDealItemResult,
  UpdateAdminFlashDealItemBody,
} from '@/types'
import {
  FLASH_DEAL_DEFAULT_MAX_PER_BUYER,
  FLASH_DEAL_MIN_DISCOUNT_AMOUNT,
  FLASH_DEAL_MIN_DISCOUNT_PERCENT,
  FLASH_DEAL_MIN_DURATION_MIN,
} from '@/utils/adminFlashDeals'
import { MIN_FLASH_PRICE } from '@/constants/business'
import { flashDiscountPercent } from '@/utils/flashDeal'
import { FLASH_DEAL_DEFAULT_MAX_ITEMS_PER_SELLER } from '@/utils/flashDealRegistration'
import { formatVND } from '@/utils/format'
import { ApiError } from '../client/errors'
import { findSkuById, normalizeText, toProductDetail, visibleProducts } from './catalogData'
import { dealSkuOf, MOCK_CAMPAIGNS, mockQuota } from './flashDealData'
import { mockNotificationInbox } from './notificationEvents'
import { paginate } from './query'
import { currentUser } from './session'
import { allShops } from './shopData'
import { mockDelay } from './store'

export interface CampaignRecord extends FlashDealRegistrationRules {
  id: string
  title: string
  slug: string
  status: FlashDealCampaignStatus
  startsAt: string
  endsAt: string
  createdAt: string
  updatedAt: string
  items: AdminFlashDealItem[]
  invitedAt: string | null
}

/** 1 đăng ký của seller (bảng catalog.flash_deal_registrations trong kế hoạch 23/11) */
export interface RegistrationRecord extends Omit<FlashDealRegistration, 'campaignTitle' | 'availableQty' | 'item'> {
  sellerId: string
  itemId: string | null
}

const NO_REGISTRATION: FlashDealRegistrationRules = {
  registrationOpensAt: null,
  registrationClosesAt: null,
  minDiscountPercent: null,
  minReputation: null,
  maxItemsPerSeller: FLASH_DEAL_DEFAULT_MAX_ITEMS_PER_SELLER,
}

const DEMO_NOW = Date.now()
const at = (minutes: number) => new Date(DEMO_NOW + minutes * 60_000).toISOString()

const fail = (statusCode: number, errorCode: string, message: string) => new ApiError({ statusCode, errorCode, message })

async function requireAdmin() {
  const me = await currentUser()
  if (!me.roles.includes('ADMIN')) throw fail(403, 'FORBIDDEN', 'You do not have permission to do this.')
  return me
}

const slugify = (title: string) =>
  normalizeText(title)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'flash-deal'

const variantLabelOf = (attrs: Record<string, string> | undefined) =>
  Object.values(attrs ?? {})
    .filter((v) => v && v.trim().toLowerCase() !== 'default')
    .join(' / ') || undefined

function validateFlashPriceBE(flashPrice: number, regularPrice: number) {
  if (!Number.isFinite(flashPrice) || !Number.isFinite(regularPrice) || flashPrice <= 0 || flashPrice >= regularPrice) {
    throw fail(400, 'INVALID_FLASH_DEAL_PRICE', 'Flash price must be greater than 0 and lower than regular price')
  }
  if (flashPrice < MIN_FLASH_PRICE) throw fail(400, 'BAD_REQUEST', `flashPrice must not be less than ${MIN_FLASH_PRICE}`)
  const discountAmount = regularPrice - flashPrice
  const discountPercent = (discountAmount / regularPrice) * 100
  if (discountAmount < FLASH_DEAL_MIN_DISCOUNT_AMOUNT && discountPercent < FLASH_DEAL_MIN_DISCOUNT_PERCENT) {
    throw fail(
      400,
      'INVALID_FLASH_DEAL_PRICE',
      `Flash deal discount must be at least ${FLASH_DEAL_MIN_DISCOUNT_PERCENT}% or ${FLASH_DEAL_MIN_DISCOUNT_AMOUNT} VND`,
    )
  }
}

let store: CampaignRecord[] | null = null
let registrations: RegistrationRecord[] = []
let regSeq = 0
/** campaignId:sellerId đã được mời (BE chống gửi trùng theo sourceEventId) */
const invited = new Set<string>()

const regularPriceOf = (sku: { price: number; originalPrice?: number | null }) =>
  sku.originalPrice && sku.originalPrice > sku.price ? sku.originalPrice : sku.price

type SeedSku = { id: string; skuCode: string; price: number; originalPrice?: number | null; availableQuantity: number; attributes?: Record<string, string>; imageUrl?: string | null }

/** Đăng ký mẫu: shop của seller@nexus.vn (usr-002) có 1 chờ duyệt + 1 bị từ chối ở đợt tối, 1 đã duyệt ở đợt trưa;
 *  2 shop khác có đăng ký chờ duyệt ở đợt tối để admin duyệt thử */
async function seedRegistrations(records: CampaignRecord[]): Promise<RegistrationRecord[]> {
  const products = await visibleProducts()
  const shops = allShops()
  const used = new Set(records.flatMap((r) => r.items.map((i) => i.productId)))
  const pickFor = (productSellerId: string, count: number) => {
    const picks: { product: Product; sku: SeedSku }[] = []
    for (const product of products) {
      if (picks.length >= count) break
      if (product.seller.id !== productSellerId || used.has(product.id)) continue
      const sku = toProductDetail(product).skus.find((s) => s.availableQuantity >= 5)
      if (!sku) continue
      used.add(product.id)
      picks.push({ product, sku })
    }
    return picks
  }
  const evening = records.find((r) => r.id === MOCK_CAMPAIGNS[1].id)!
  const midday = records.find((r) => r.id === MOCK_CAMPAIGNS[0].id)!
  const make = (
    campaign: CampaignRecord,
    sellerId: string,
    { product, sku }: { product: Product; sku: SeedSku },
    off: number,
    status: RegistrationRecord['status'],
    minutesAgo: number,
    extra: Partial<RegistrationRecord> = {},
  ): RegistrationRecord => {
    const regularPrice = regularPriceOf(sku)
    const flashPrice = Math.round((regularPrice * (100 - off)) / 100 / 1000) * 1000
    regSeq += 1
    return {
      id: `fdr-${regSeq}`,
      campaignId: campaign.id,
      sellerId,
      status,
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      imageUrl: sku.imageUrl || product.imageUrl,
      skuId: sku.id,
      skuCode: sku.skuCode,
      variantAttributes: sku.attributes ?? null,
      regularPrice,
      flashPrice,
      discountPercent: flashDiscountPercent(flashPrice, regularPrice),
      quotaQty: 5,
      maxPerBuyer: 2,
      rejectReason: null,
      reviewedAt: status === 'PENDING' ? null : at(-minutesAgo + 20),
      itemId: null,
      createdAt: at(-minutesAgo),
      updatedAt: at(-minutesAgo),
      ...extra,
    }
  }

  const out: RegistrationRecord[] = []
  const mine = shops.find((s) => s.sellerId === 'usr-002') ?? shops[0]
  const others = shops.filter((s) => s !== mine)
  const own = pickFor(mine.productSellerId, 3)
  if (own[0]) out.push(make(evening, mine.sellerId, own[0], 15, 'PENDING', 40))
  if (own[1])
    out.push(make(evening, mine.sellerId, own[1], 6, 'REJECTED', 90, { rejectReason: 'Please offer at least 10% off for this sale and register again.' }))
  if (own[2]) {
    const approved = make(midday, mine.sellerId, own[2], 20, 'APPROVED', 500)
    const item: AdminFlashDealItem = {
      id: `afdi-${approved.id}`,
      campaignId: midday.id,
      skuId: approved.skuId,
      skuCode: approved.skuCode,
      productId: approved.productId,
      productName: approved.productName,
      productSlug: approved.productSlug,
      imageUrl: approved.imageUrl ?? '',
      variantLabel: variantLabelOf(approved.variantAttributes ?? undefined),
      regularPrice: approved.regularPrice,
      availableQty: Math.max(own[2].sku.availableQuantity, approved.quotaQty),
      flashPrice: approved.flashPrice,
      quotaQty: approved.quotaQty,
      soldQty: 3,
      maxPerBuyer: approved.maxPerBuyer,
      status: 'ACTIVE',
    }
    midday.items.push(item)
    approved.itemId = item.id
    out.push(approved)
  }
  others
    .filter((shop) => shop.status === 'ACTIVE' && shop.reputationScore >= (evening.minReputation ?? 0))
    .slice(0, 2)
    .forEach((shop, i) => {
      const [pick] = pickFor(shop.productSellerId, 1)
      if (pick) out.push(make(evening, shop.sellerId, pick, 12 + i * 8, 'PENDING', 25 + i * 15))
    })
  return out
}

/** Như scheduler BE (mục 7 kế hoạch): đợt đã chạy / kết thúc / bị huỷ thì đăng ký còn chờ duyệt hết hiệu lực */
export function expireDueRegistrations(records: CampaignRecord[], now = Date.now()) {
  for (const reg of registrations) {
    if (reg.status !== 'PENDING') continue
    const campaign = records.find((r) => r.id === reg.campaignId)
    if (!campaign) continue
    const started = campaign.status === 'ACTIVE' || campaign.status === 'ENDED' || Date.parse(campaign.startsAt) <= now
    if (!started && campaign.status !== 'CANCELLED') continue
    reg.status = 'EXPIRED'
    reg.updatedAt = new Date(now).toISOString()
    notifySeller(reg, 'FLASH_DEAL_REGISTRATION_EXPIRED', 'Flash deal registration expired', `${reg.productName} was not reviewed before ${campaign.title} started.`)
  }
}

function notifySeller(reg: RegistrationRecord, type: string, title: string, content: string) {
  mockNotificationInbox.send(reg.sellerId, {
    type,
    title,
    content,
    actionUrl: `/seller/flash-deals/${reg.campaignId}`,
    metadata: { campaignId: reg.campaignId, registrationId: reg.id, productId: reg.productId, skuId: reg.skuId },
  })
}

export const registrationStore = () => registrations
export const nextRegistrationId = () => {
  regSeq += 1
  return `fdr-${regSeq}`
}

export function registrationCountsOf(campaignId: string, sellerId?: string): FlashDealRegistrationCounts {
  const rows = registrations.filter((r) => r.campaignId === campaignId && (!sellerId || r.sellerId === sellerId))
  return {
    pending: rows.filter((r) => r.status === 'PENDING').length,
    approved: rows.filter((r) => r.status === 'APPROVED').length,
    rejected: rows.filter((r) => r.status === 'REJECTED').length,
  }
}

/** Đăng ký → dạng BE trả (thêm tên đợt, tồn kho hiện tại, item đã tạo khi duyệt) */
export async function toRegistrationView(reg: RegistrationRecord, campaign: CampaignRecord): Promise<FlashDealRegistration> {
  const { sellerId, itemId, ...rest } = reg
  void sellerId
  const item = itemId ? campaign.items.find((i) => i.id === itemId) : undefined
  const match = await findSkuById(reg.skuId)
  return {
    ...rest,
    campaignTitle: campaign.title,
    availableQty: Math.max(0, match?.sku.availableQuantity ?? 0),
    item: item ? { id: item.id, status: item.status, soldQty: item.soldQty, quotaQty: item.quotaQty } : null,
  }
}

function applyRegistrationRules(target: CampaignRecord, body: Partial<AdminFlashDealCampaignBody>) {
  if (body.registrationOpensAt === null || body.registrationClosesAt === null) {
    Object.assign(target, { ...NO_REGISTRATION, maxItemsPerSeller: target.maxItemsPerSeller })
    return
  }
  if (body.registrationOpensAt === undefined && body.registrationClosesAt === undefined) return
  const opens = Date.parse(body.registrationOpensAt ?? '')
  const closes = Date.parse(body.registrationClosesAt ?? '')
  if (Number.isNaN(opens) || Number.isNaN(closes) || opens >= closes || closes > Date.parse(target.startsAt)) {
    throw fail(400, 'INVALID_FLASH_DEAL_REGISTRATION_WINDOW', 'Registration must open before it closes and close before the campaign starts')
  }
  target.registrationOpensAt = new Date(opens).toISOString()
  target.registrationClosesAt = new Date(closes).toISOString()
  if (body.minDiscountPercent !== undefined) target.minDiscountPercent = body.minDiscountPercent
  if (body.minReputation !== undefined) target.minReputation = body.minReputation
  if (body.maxItemsPerSeller !== undefined) target.maxItemsPerSeller = body.maxItemsPerSeller
}
let seq = 100

async function ensureStore(): Promise<CampaignRecord[]> {
  if (store) return store
  const products = await visibleProducts()
  const dealProducts = products.filter((p) => p.isDeal)
  const otherProducts = products.filter((p) => !p.isDeal)

  const makeItem = (campaignId: string, product: (typeof products)[number], idx: number, soldOverride?: number): AdminFlashDealItem | null => {
    const detail = toProductDetail(product)
    const sku = dealSkuOf(detail.skus) ?? detail.skus[0]
    if (!sku) return null
    const regularPrice = sku.originalPrice && sku.originalPrice > sku.price ? sku.originalPrice : Math.round(sku.price * 1.25)
    const flashPrice = sku.originalPrice && sku.originalPrice > sku.price ? sku.price : Math.round(sku.price * 0.8)
    const availableQty = Math.max(sku.availableQuantity, 12)
    const quotaQty = Math.min(availableQty, Math.max(5, mockQuota(product, Math.min(availableQty, 15))))
    const soldQty = soldOverride != null ? Math.min(quotaQty, soldOverride) : Math.min(quotaQty, Math.round((quotaQty * (product.dealSoldPercent ?? 35)) / 100))
    return {
      id: `afdi-${campaignId}-${idx + 1}`,
      campaignId,
      skuId: sku.id,
      skuCode: sku.skuCode,
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      imageUrl: sku.imageUrl || product.imageUrl,
      variantLabel: variantLabelOf(sku.attributes),
      regularPrice,
      availableQty,
      flashPrice,
      quotaQty,
      soldQty,
      maxPerBuyer: FLASH_DEAL_DEFAULT_MAX_PER_BUYER,
      status: 'ACTIVE',
    }
  }

  const middayItems = dealProducts
    .slice(0, 4)
    .map((p, i) => makeItem(MOCK_CAMPAIGNS[0].id, p, i))
    .filter((item): item is AdminFlashDealItem => item !== null)

  const eveningItems = [...dealProducts.slice(4, 6), ...otherProducts.slice(0, 2)]
    .slice(0, 3)
    .map((p, i) => makeItem(MOCK_CAMPAIGNS[1].id, p, i, 0))
    .filter((item): item is AdminFlashDealItem => item !== null)

  const endedItems = otherProducts
    .slice(2, 4)
    .map((p, i) => makeItem('fdc-morning-ended', p, i, 10))
    .filter((item): item is AdminFlashDealItem => item !== null)

  store = [
    {
      ...MOCK_CAMPAIGNS[0],
      createdAt: at(-180),
      updatedAt: at(-45),
      items: middayItems,
      // Đợt đang chạy, đã hết hạn đăng ký: seller xem được SKU đã duyệt bán được bao nhiêu
      ...NO_REGISTRATION,
      registrationOpensAt: at(-600),
      registrationClosesAt: at(-60),
      invitedAt: at(-590),
    },
    {
      ...MOCK_CAMPAIGNS[1],
      createdAt: at(-120),
      updatedAt: at(-30),
      items: eveningItems,
      // Đang nhận đăng ký, có luật riêng: giảm ít nhất 10%, uy tín 70+, tối đa 3 SKU mỗi shop
      registrationOpensAt: at(-120),
      registrationClosesAt: at(150),
      minDiscountPercent: 10,
      minReputation: 70,
      maxItemsPerSeller: 3,
      invitedAt: at(-118),
    },
    {
      ...MOCK_CAMPAIGNS[2],
      createdAt: at(-90),
      updatedAt: at(-20),
      items: [],
      // Đang nhận đăng ký nhưng cần uy tín 95+: shop mock usr-002 (dưới 95 điểm) thấy lý do không đăng ký được
      ...NO_REGISTRATION,
      registrationOpensAt: at(-30),
      registrationClosesAt: at(420),
      minReputation: 95,
      invitedAt: null,
    },
    {
      id: 'fdc-weekend-draft',
      title: 'Weekend Audio Spotlight',
      slug: 'weekend-audio-spotlight',
      status: 'DRAFT',
      startsAt: at(1440),
      endsAt: at(1620),
      createdAt: at(-60),
      updatedAt: at(-15),
      items: [],
      // Bản nháp đã đặt luật đăng ký: seller chưa thấy cho tới khi admin chuyển Scheduled
      ...NO_REGISTRATION,
      registrationOpensAt: at(60),
      registrationClosesAt: at(1380),
      minDiscountPercent: 15,
      invitedAt: null,
    },
    {
      id: 'fdc-morning-ended',
      title: 'Morning Coffee & Audio Deals',
      slug: 'morning-coffee-audio-deals',
      status: 'ENDED',
      startsAt: at(-360),
      endsAt: at(-180),
      createdAt: at(-600),
      updatedAt: at(-180),
      items: endedItems,
      ...NO_REGISTRATION,
      invitedAt: null,
    },
    {
      id: 'fdc-weekend-cancelled',
      title: 'Weekend Preview Flash Sale',
      slug: 'weekend-preview-flash-sale',
      status: 'CANCELLED',
      startsAt: at(1200),
      endsAt: at(1320),
      createdAt: at(-240),
      updatedAt: at(-60),
      items: [],
      ...NO_REGISTRATION,
      invitedAt: null,
    },
  ]

  registrations = await seedRegistrations(store)
  return store
}

const activeItemsOf = (record: CampaignRecord) => record.items.filter((item) => item.status !== 'CANCELLED')

const toSummaryRow = (record: CampaignRecord): AdminFlashDealCampaign => {
  const nonCancelled = activeItemsOf(record)
  return {
    id: record.id,
    title: record.title,
    slug: record.slug,
    status: record.status,
    startsAt: record.startsAt,
    endsAt: record.endsAt,
    itemCount: nonCancelled.length,
    totalQuota: nonCancelled.reduce((sum, item) => sum + item.quotaQty, 0),
    totalSold: nonCancelled.reduce((sum, item) => sum + item.soldQty, 0),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    registrationOpensAt: record.registrationOpensAt,
    registrationClosesAt: record.registrationClosesAt,
    minDiscountPercent: record.minDiscountPercent,
    minReputation: record.minReputation,
    maxItemsPerSeller: record.maxItemsPerSeller,
    registrationCounts: registrationCountsOf(record.id),
    invitedAt: record.invitedAt,
  }
}

const toDetail = (record: CampaignRecord): AdminFlashDealCampaignDetail => ({
  ...toSummaryRow(record),
  items: record.items.map((item) => ({ ...item })),
})

function buildSummary(records: CampaignRecord[]): AdminFlashDealSummary {
  return {
    activeCount: records.filter((r) => r.status === 'ACTIVE').length,
    scheduledCount: records.filter((r) => r.status === 'SCHEDULED').length,
    endedCount: records.filter((r) => r.status === 'ENDED').length,
    cancelledCount: records.filter((r) => r.status === 'CANCELLED').length,
    draftCount: records.filter((r) => r.status === 'DRAFT').length,
    totalItems: records.reduce((sum, r) => sum + activeItemsOf(r).length, 0),
    totalSold: records.reduce((sum, r) => sum + activeItemsOf(r).reduce((s, i) => s + i.soldQty, 0), 0),
  }
}

export async function listAdminFlashDeals({ page = 1, limit = 20, status, search }: AdminFlashDealQuery = {}): Promise<AdminFlashDealPage> {
  await mockDelay()
  await requireAdmin()
  const records = await ensureStore()
  const summary = buildSummary(records)

  let filtered = records
  if (status && status !== 'ALL') {
    filtered = filtered.filter((r) => r.status === status)
  }
  const needle = normalizeText(search ?? '').trim()
  if (needle) {
    filtered = filtered.filter((r) => normalizeText(`${r.title} ${r.slug}`).includes(needle))
  }

  const safeLimit = Math.min(100, Math.max(1, limit))
  const safePage = Math.max(1, page)
  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / safeLimit))
  const start = (safePage - 1) * safeLimit
  const items = filtered.slice(start, start + safeLimit).map(toSummaryRow)

  return { items, summary, page: safePage, limit: safeLimit, total, totalPages }
}

export async function getAdminFlashDeal(id: string): Promise<AdminFlashDealCampaignDetail> {
  await mockDelay()
  await requireAdmin()
  const records = await ensureStore()
  const found = records.find((r) => r.id === id || r.slug === id)
  if (!found) throw fail(404, 'FLASH_DEAL_CAMPAIGN_NOT_FOUND', 'Flash deal campaign not found')
  return toDetail(found)
}

export async function createAdminFlashDeal(body: AdminFlashDealCampaignBody): Promise<AdminFlashDealCampaign> {
  await mockDelay()
  await requireAdmin()
  const records = await ensureStore()

  const title = body.title.trim()
  const startMs = Date.parse(body.startsAt)
  const endMs = Date.parse(body.endsAt)
  if (title.length < 2) throw fail(400, 'BAD_REQUEST', 'Campaign title must be at least 2 characters.')
  if (Number.isNaN(startMs) || startMs < Date.now() - 60_000) {
    throw fail(400, 'INVALID_FLASH_DEAL_SCHEDULE', 'Campaign startsAt cannot be in the past')
  }
  if (Number.isNaN(endMs) || endMs - startMs < FLASH_DEAL_MIN_DURATION_MIN * 60_000) {
    throw fail(400, 'INVALID_FLASH_DEAL_SCHEDULE', `Flash deal campaign must last at least ${FLASH_DEAL_MIN_DURATION_MIN} minutes`)
  }

  seq += 1
  const nowIso = new Date().toISOString()
  const created: CampaignRecord = {
    id: `fdc-${seq}`,
    title,
    slug: `${slugify(title)}-${seq}`,
    status: body.status ?? 'SCHEDULED',
    startsAt: new Date(startMs).toISOString(),
    endsAt: new Date(endMs).toISOString(),
    createdAt: nowIso,
    updatedAt: nowIso,
    items: [],
    ...NO_REGISTRATION,
    invitedAt: null,
  }
  applyRegistrationRules(created, body)
  records.unshift(created)
  return toSummaryRow(created)
}

export async function updateAdminFlashDeal(
  id: string,
  body: Partial<AdminFlashDealCampaignBody>,
): Promise<AdminFlashDealCampaign> {
  await mockDelay()
  await requireAdmin()
  const records = await ensureStore()
  const target = records.find((r) => r.id === id)
  if (!target) throw fail(404, 'FLASH_DEAL_CAMPAIGN_NOT_FOUND', 'Flash deal campaign not found')
  if (target.status === 'ENDED' || target.status === 'CANCELLED') {
    throw fail(409, 'FLASH_DEAL_NOT_EDITABLE', 'Cannot edit an ended or cancelled flash deal campaign')
  }

  if (target.status === 'ACTIVE') {
    if (body.startsAt !== undefined && Date.parse(body.startsAt) !== Date.parse(target.startsAt)) {
      throw fail(400, 'INVALID_FLASH_DEAL_SCHEDULE', 'Cannot change startsAt of an active flash deal campaign')
    }
    if (body.status !== undefined) {
      throw fail(409, 'FLASH_DEAL_NOT_EDITABLE', 'Cannot revert status of an active flash deal campaign')
    }
  }

  const nextTitle = body.title !== undefined ? body.title.trim() : target.title
  const nextStartsAt = body.startsAt ?? target.startsAt
  const nextEndsAt = body.endsAt ?? target.endsAt
  const startMs = Date.parse(nextStartsAt)
  const endMs = Date.parse(nextEndsAt)

  if (nextTitle.length < 2) throw fail(400, 'BAD_REQUEST', 'Campaign title must be at least 2 characters.')
  if (target.status !== 'ACTIVE' && body.startsAt !== undefined && (Number.isNaN(startMs) || startMs < Date.now() - 60_000)) {
    throw fail(400, 'INVALID_FLASH_DEAL_SCHEDULE', 'Campaign startsAt cannot be in the past')
  }
  if (Number.isNaN(endMs) || endMs - startMs < FLASH_DEAL_MIN_DURATION_MIN * 60_000) {
    throw fail(400, 'INVALID_FLASH_DEAL_SCHEDULE', `Flash deal campaign must last at least ${FLASH_DEAL_MIN_DURATION_MIN} minutes`)
  }

  const touchesRules = ['registrationOpensAt', 'registrationClosesAt', 'minDiscountPercent', 'minReputation', 'maxItemsPerSeller'].some(
    (key) => key in body,
  )
  if (touchesRules && target.status === 'ACTIVE') {
    throw fail(409, 'FLASH_DEAL_NOT_EDITABLE', 'Cannot change registration rules of an active flash deal campaign')
  }

  target.title = nextTitle
  target.startsAt = new Date(startMs).toISOString()
  target.endsAt = new Date(endMs).toISOString()
  if (touchesRules) {
    applyRegistrationRules(target, {
      registrationOpensAt: target.registrationOpensAt ?? undefined,
      registrationClosesAt: target.registrationClosesAt ?? undefined,
      ...body,
    })
  }
  if (body.status && target.status !== 'ACTIVE') target.status = body.status
  target.updatedAt = new Date().toISOString()

  return toSummaryRow(target)
}

export async function addAdminFlashDealItem(campaignId: string, body: AdminFlashDealItemBody): Promise<AdminFlashDealItem> {
  await mockDelay()
  await requireAdmin()
  const records = await ensureStore()
  const campaign = records.find((r) => r.id === campaignId)
  if (!campaign) throw fail(404, 'FLASH_DEAL_CAMPAIGN_NOT_FOUND', 'Flash deal campaign not found')
  return insertItem(campaign, body)
}

/** Thân của addItem, dùng chung cho admin tự thêm SKU và duyệt đăng ký của seller (mục 5.4 kế hoạch 23/11) */
async function insertItem(campaign: CampaignRecord, body: AdminFlashDealItemBody): Promise<AdminFlashDealItem> {
  if (campaign.status === 'ENDED' || campaign.status === 'CANCELLED') {
    throw fail(409, 'FLASH_DEAL_NOT_EDITABLE', 'Cannot add items to an ended or cancelled flash deal campaign')
  }

  const match = await findSkuById(body.skuId)
  if (!match) throw fail(404, 'SKU_NOT_FOUND', 'SKU not found')

  if (campaign.items.some((item) => item.skuId === body.skuId)) {
    throw fail(409, 'FLASH_DEAL_ITEM_DUPLICATE', 'SKU already exists in this flash deal campaign')
  }
  if (campaign.items.some((item) => item.productId === match.product.id && item.status !== 'CANCELLED')) {
    throw fail(409, 'FLASH_DEAL_PRODUCT_DUPLICATE', 'Another SKU of this product is already included in this flash deal campaign')
  }

  const regularPrice = match.sku.originalPrice && match.sku.originalPrice > match.sku.price ? match.sku.originalPrice : match.sku.price
  const availableQty = Math.max(0, match.sku.availableQuantity)
  validateFlashPriceBE(body.flashPrice, regularPrice)
  if (!Number.isInteger(body.quotaQty) || body.quotaQty < 1 || body.quotaQty > availableQty) {
    throw fail(409, 'INSUFFICIENT_STOCK', `Quota (${body.quotaQty}) exceeds available inventory (${availableQty})`)
  }
  if (!Number.isInteger(body.maxPerBuyer) || body.maxPerBuyer < 1 || body.maxPerBuyer > body.quotaQty) {
    throw fail(400, 'BAD_REQUEST', 'Max per buyer must be between 1 and the item quota.')
  }

  seq += 1
  const item: AdminFlashDealItem = {
    id: `afdi-${seq}`,
    campaignId: campaign.id,
    skuId: match.sku.id,
    skuCode: match.sku.skuCode,
    productId: match.product.id,
    productName: match.product.name,
    productSlug: match.product.slug,
    imageUrl: match.sku.imageUrl || match.product.imageUrl,
    variantLabel: variantLabelOf(match.sku.attributes),
    regularPrice,
    availableQty,
    flashPrice: body.flashPrice,
    quotaQty: body.quotaQty,
    soldQty: 0,
    maxPerBuyer: body.maxPerBuyer,
    status: body.status ?? 'ACTIVE',
  }
  campaign.items.push(item)
  campaign.updatedAt = new Date().toISOString()
  return { ...item }
}

export async function updateAdminFlashDealItem(
  campaignId: string,
  itemId: string,
  body: UpdateAdminFlashDealItemBody,
): Promise<AdminFlashDealItem> {
  await mockDelay()
  await requireAdmin()
  const records = await ensureStore()
  const campaign = records.find((r) => r.id === campaignId)
  if (!campaign) throw fail(404, 'FLASH_DEAL_CAMPAIGN_NOT_FOUND', 'Flash deal campaign not found')
  if (campaign.status === 'ENDED' || campaign.status === 'CANCELLED') {
    throw fail(409, 'FLASH_DEAL_NOT_EDITABLE', 'Cannot update items in an ended or cancelled flash deal campaign')
  }
  const item = campaign.items.find((entry) => entry.id === itemId)
  if (!item) throw fail(404, 'FLASH_DEAL_ITEM_NOT_FOUND', 'Flash deal item not found')

  if (body.flashPrice !== undefined) {
    if (campaign.status !== 'DRAFT' && campaign.status !== 'SCHEDULED') {
      throw fail(409, 'FLASH_DEAL_PRICE_LOCKED', 'Flash price can only be updated while campaign is DRAFT or SCHEDULED')
    }
    validateFlashPriceBE(body.flashPrice, item.regularPrice)
  }

  const nextQuota = body.quotaQty ?? item.quotaQty
  if (body.quotaQty !== undefined) {
    if (!Number.isInteger(nextQuota) || nextQuota < item.soldQty) {
      throw fail(400, 'QUOTA_BELOW_SOLD', `Quota (${nextQuota}) cannot be lower than already sold quantity (${item.soldQty})`)
    }
    if (nextQuota - item.soldQty > item.availableQty) {
      throw fail(409, 'INSUFFICIENT_STOCK', `Remaining quota exceeds available inventory (${item.availableQty})`)
    }
  }

  const nextMaxPerBuyer = body.maxPerBuyer ?? item.maxPerBuyer
  if (!Number.isInteger(nextMaxPerBuyer) || nextMaxPerBuyer < 1 || nextMaxPerBuyer > nextQuota) {
    throw fail(400, 'BAD_REQUEST', 'Max per buyer must be between 1 and the item quota.')
  }

  if (body.flashPrice !== undefined) item.flashPrice = body.flashPrice
  item.quotaQty = nextQuota
  item.maxPerBuyer = nextMaxPerBuyer
  if (body.status) item.status = body.status
  campaign.updatedAt = new Date().toISOString()
  return { ...item }
}

export async function removeAdminFlashDealItem(
  campaignId: string,
  itemId: string,
): Promise<RemoveAdminFlashDealItemResult> {
  await mockDelay()
  await requireAdmin()
  const records = await ensureStore()
  const campaign = records.find((r) => r.id === campaignId)
  if (!campaign) throw fail(404, 'FLASH_DEAL_CAMPAIGN_NOT_FOUND', 'Flash deal campaign not found')
  if (campaign.status === 'ENDED' || campaign.status === 'CANCELLED') {
    throw fail(409, 'FLASH_DEAL_NOT_EDITABLE', 'Cannot remove items from an ended or cancelled flash deal campaign')
  }
  const idx = campaign.items.findIndex((entry) => entry.id === itemId)
  if (idx === -1) throw fail(404, 'FLASH_DEAL_ITEM_NOT_FOUND', 'Flash deal item not found')

  const item = campaign.items[idx]
  if (item.soldQty === 0) {
    campaign.items.splice(idx, 1)
    campaign.updatedAt = new Date().toISOString()
    return { id: itemId, campaignId, mode: 'DELETED' }
  }

  item.status = 'CANCELLED'
  campaign.updatedAt = new Date().toISOString()
  return { id: itemId, campaignId, mode: 'CANCELLED' }
}

export async function cancelAdminFlashDeal(id: string): Promise<AdminFlashDealCampaign> {
  await mockDelay()
  await requireAdmin()
  const records = await ensureStore()
  const target = records.find((r) => r.id === id)
  if (!target) throw fail(404, 'FLASH_DEAL_CAMPAIGN_NOT_FOUND', 'Flash deal campaign not found')
  if (target.status === 'ENDED' || target.status === 'CANCELLED') {
    throw fail(409, 'FLASH_DEAL_ALREADY_CLOSED', 'Flash deal campaign is already ended or cancelled')
  }
  target.status = 'CANCELLED'
  target.updatedAt = new Date().toISOString()
  // Báo seller có SKU đã duyệt; đăng ký còn chờ thì hết hiệu lực
  const notified = new Set<string>()
  for (const reg of registrations.filter((r) => r.campaignId === target.id && r.status === 'APPROVED')) {
    if (notified.has(reg.sellerId)) continue
    notified.add(reg.sellerId)
    notifySeller(reg, 'FLASH_DEAL_CAMPAIGN_CANCELLED', 'Flash sale cancelled', `${target.title} was cancelled. Your items return to their regular price.`)
  }
  expireDueRegistrations(records)
  return toSummaryRow(target)
}

// ---- Duyệt đăng ký của seller (BE-FDR-03) ----

async function findCampaign(id: string) {
  const records = await ensureStore()
  expireDueRegistrations(records)
  const campaign = records.find((r) => r.id === id)
  if (!campaign) throw fail(404, 'FLASH_DEAL_CAMPAIGN_NOT_FOUND', 'Flash deal campaign not found')
  return campaign
}

async function toAdminRegistration(reg: RegistrationRecord, campaign: CampaignRecord): Promise<AdminFlashDealRegistration> {
  const shop = allShops().find((s) => s.sellerId === reg.sellerId)
  return {
    ...(await toRegistrationView(reg, campaign)),
    seller: { id: reg.sellerId, shopName: shop?.name ?? 'Unknown shop', shopSlug: shop?.slug ?? null, reputationScore: shop?.reputationScore ?? 0 },
  }
}

export async function listAdminFlashDealRegistrations(
  campaignId: string,
  { page = 1, limit = 20, status }: AdminFlashDealRegistrationQuery = {},
): Promise<Paginated<AdminFlashDealRegistration>> {
  await mockDelay()
  await requireAdmin()
  const campaign = await findCampaign(campaignId)
  // Chờ duyệt lên trước (cũ nhất trước, duyệt theo thứ tự gửi), còn lại mới nhất trước
  const pendingFirst = (a: RegistrationRecord, b: RegistrationRecord) => {
    if (a.status === 'PENDING' && b.status === 'PENDING') return Date.parse(a.createdAt) - Date.parse(b.createdAt)
    if (a.status === 'PENDING') return -1
    if (b.status === 'PENDING') return 1
    return Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
  }
  const rows = registrations
    .filter((r) => r.campaignId === campaign.id && (!status || status === 'ALL' || r.status === status))
    .sort(pendingFirst)
  const pageData = paginate(rows, { page, limit: Math.min(100, Math.max(1, limit)) })
  return { items: await Promise.all(pageData.items.map((r) => toAdminRegistration(r, campaign))), meta: pageData.meta }
}

function findPendingRegistration(campaign: CampaignRecord, registrationId: string) {
  const reg = registrations.find((r) => r.id === registrationId && r.campaignId === campaign.id)
  if (!reg) throw fail(404, 'FLASH_DEAL_REGISTRATION_NOT_FOUND', 'Flash deal registration not found')
  if (reg.status !== 'PENDING') throw fail(409, 'FLASH_DEAL_REGISTRATION_NOT_EDITABLE', 'Only pending registrations can be reviewed')
  return reg
}

export async function approveAdminFlashDealRegistration(campaignId: string, registrationId: string): Promise<AdminFlashDealRegistration> {
  await mockDelay()
  await requireAdmin()
  const campaign = await findCampaign(campaignId)
  const reg = findPendingRegistration(campaign, registrationId)
  // Lỗi luật (hết kho, trùng SKU...) thì ném lỗi, đăng ký vẫn chờ duyệt như BE
  const item = await insertItem(campaign, { skuId: reg.skuId, flashPrice: reg.flashPrice, quotaQty: reg.quotaQty, maxPerBuyer: reg.maxPerBuyer })
  const nowIso = new Date().toISOString()
  Object.assign(reg, { status: 'APPROVED', itemId: item.id, reviewedAt: nowIso, updatedAt: nowIso })
  notifySeller(reg, 'FLASH_DEAL_REGISTRATION_APPROVED', 'Flash deal approved', `${reg.productName} will sell at ${formatVND(reg.flashPrice)} in ${campaign.title}.`)
  return toAdminRegistration(reg, campaign)
}

export async function rejectAdminFlashDealRegistration(
  campaignId: string,
  registrationId: string,
  reason: string,
): Promise<AdminFlashDealRegistration> {
  await mockDelay()
  await requireAdmin()
  const campaign = await findCampaign(campaignId)
  const reg = findPendingRegistration(campaign, registrationId)
  const clean = reason.trim()
  if (clean.length < 5 || clean.length > 500) throw fail(400, 'BAD_REQUEST', 'Please give a reason between 5 and 500 characters.')
  const nowIso = new Date().toISOString()
  Object.assign(reg, { status: 'REJECTED', rejectReason: clean, reviewedAt: nowIso, updatedAt: nowIso })
  notifySeller(reg, 'FLASH_DEAL_REGISTRATION_REJECTED', 'Flash deal registration declined', `${reg.productName}: ${clean}`)
  return toAdminRegistration(reg, campaign)
}

const shortDateTime = (iso: string) => new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

export async function inviteFlashDealSellers(campaignId: string): Promise<FlashDealInviteResult> {
  await mockDelay()
  await requireAdmin()
  const campaign = await findCampaign(campaignId)
  const closesAt = campaign.registrationClosesAt
  if (!campaign.registrationOpensAt || !closesAt) {
    throw fail(409, 'FLASH_DEAL_REGISTRATION_CLOSED', 'This campaign does not accept seller registrations')
  }
  if (campaign.status !== 'SCHEDULED' || Date.parse(closesAt) <= Date.now()) {
    throw fail(409, 'FLASH_DEAL_REGISTRATION_CLOSED', 'Sellers can only be invited while a scheduled campaign is taking registrations')
  }
  const eligible = allShops().filter((s) => s.status === 'ACTIVE' && s.reputationScore >= (campaign.minReputation ?? 0))
  for (const shop of eligible) {
    const key = `${campaign.id}:${shop.sellerId}`
    if (invited.has(key)) continue
    invited.add(key)
    mockNotificationInbox.send(shop.sellerId, {
      type: 'FLASH_DEAL_INVITATION',
      title: 'Flash sale is open for registration',
      content: `${campaign.title} runs ${shortDateTime(campaign.startsAt)}. Register your SKUs before ${shortDateTime(closesAt)}.`,
      actionUrl: `/seller/flash-deals/${campaign.id}`,
      metadata: { campaignId: campaign.id },
    })
  }
  campaign.invitedAt = new Date().toISOString()
  return { invited: eligible.length, invitedAt: campaign.invitedAt }
}

/** Cho sellerFlashDeal.mock.ts dùng chung kho đợt (đã cho hết hạn các đăng ký tới hạn) */
export async function ensureFlashDealStore() {
  const records = await ensureStore()
  expireDueRegistrations(records)
  return records
}

export { insertItem as insertFlashDealItem, notifySeller as notifyFlashDealSeller, regularPriceOf as flashRegularPriceOf }

/** Chỉ dùng cho unit test reset lại dữ liệu trong bộ nhớ */
export function resetAdminFlashDealsMock() {
  store = null
  seq = 100
  registrations = []
  regSeq = 0
  invited.clear()
}
