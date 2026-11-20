// Mock Admin Flash Deals (FE-FD-03): cùng chữ ký với admin.api.ts để chạy chế độ mock khi BE-FD-03 chưa merge.
import type {
  AdminFlashDealCampaign,
  AdminFlashDealCampaignBody,
  AdminFlashDealCampaignDetail,
  AdminFlashDealItem,
  AdminFlashDealItemBody,
  AdminFlashDealPage,
  AdminFlashDealQuery,
  AdminFlashDealSummary,
  FlashDealCampaignStatus,
  UpdateAdminFlashDealItemBody,
} from '@/types'
import { FLASH_DEAL_DEFAULT_MAX_PER_BUYER, FLASH_DEAL_MIN_DURATION_MIN } from '@/utils/adminFlashDeals'
import { ApiError } from '../client/errors'
import { findSkuById, normalizeText, toProductDetail, visibleProducts } from './catalogData'
import { dealSkuOf, MOCK_CAMPAIGNS, mockQuota } from './flashDealData'
import { currentUser } from './session'
import { mockDelay } from './store'

interface CampaignRecord {
  id: string
  title: string
  slug: string
  status: FlashDealCampaignStatus
  startsAt: string
  endsAt: string
  cancelReason: string | null
  createdAt: string
  updatedAt: string
  items: AdminFlashDealItem[]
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

let store: CampaignRecord[] | null = null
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
      cancelReason: null,
      createdAt: at(-180),
      updatedAt: at(-45),
      items: middayItems,
    },
    {
      ...MOCK_CAMPAIGNS[1],
      cancelReason: null,
      createdAt: at(-120),
      updatedAt: at(-30),
      items: eveningItems,
    },
    {
      ...MOCK_CAMPAIGNS[2],
      cancelReason: null,
      createdAt: at(-90),
      updatedAt: at(-20),
      items: [],
    },
    {
      id: 'fdc-morning-ended',
      title: 'Morning Coffee & Audio Deals',
      slug: 'morning-coffee-audio-deals',
      status: 'ENDED',
      startsAt: at(-360),
      endsAt: at(-180),
      cancelReason: null,
      createdAt: at(-600),
      updatedAt: at(-180),
      items: endedItems,
    },
    {
      id: 'fdc-weekend-cancelled',
      title: 'Weekend Preview Flash Sale',
      slug: 'weekend-preview-flash-sale',
      status: 'CANCELLED',
      startsAt: at(1200),
      endsAt: at(1320),
      cancelReason: 'Replaced with updated seasonal pricing',
      createdAt: at(-240),
      updatedAt: at(-60),
      items: [],
    },
  ]

  return store
}

const toSummaryRow = (record: CampaignRecord): AdminFlashDealCampaign => ({
  id: record.id,
  title: record.title,
  slug: record.slug,
  status: record.status,
  startsAt: record.startsAt,
  endsAt: record.endsAt,
  itemCount: record.items.length,
  totalQuota: record.items.reduce((sum, item) => sum + item.quotaQty, 0),
  totalSold: record.items.reduce((sum, item) => sum + item.soldQty, 0),
  cancelReason: record.cancelReason,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt,
})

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
    totalItems: records.reduce((sum, r) => sum + r.items.length, 0),
    totalSold: records.reduce((sum, r) => sum + r.items.reduce((s, i) => s + i.soldQty, 0), 0),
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
  if (!found) throw fail(404, 'RESOURCE_NOT_FOUND', 'Flash Deal campaign not found.')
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
    throw fail(400, 'BAD_REQUEST', 'Start time cannot be in the past.')
  }
  if (Number.isNaN(endMs) || endMs - startMs < FLASH_DEAL_MIN_DURATION_MIN * 60_000) {
    throw fail(400, 'BAD_REQUEST', `Campaign duration must be at least ${FLASH_DEAL_MIN_DURATION_MIN} minutes.`)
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
    cancelReason: null,
    createdAt: nowIso,
    updatedAt: nowIso,
    items: [],
  }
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
  if (!target) throw fail(404, 'RESOURCE_NOT_FOUND', 'Flash Deal campaign not found.')
  if (target.status === 'ENDED' || target.status === 'CANCELLED') {
    throw fail(409, 'CONFLICT', 'Ended or cancelled campaigns cannot be edited.')
  }

  const nextTitle = body.title !== undefined ? body.title.trim() : target.title
  const nextStartsAt = body.startsAt ?? target.startsAt
  const nextEndsAt = body.endsAt ?? target.endsAt
  const startMs = Date.parse(nextStartsAt)
  const endMs = Date.parse(nextEndsAt)

  if (nextTitle.length < 2) throw fail(400, 'BAD_REQUEST', 'Campaign title must be at least 2 characters.')
  if (target.status !== 'ACTIVE' && body.startsAt !== undefined && (Number.isNaN(startMs) || startMs < Date.now() - 60_000)) {
    throw fail(400, 'BAD_REQUEST', 'Start time cannot be in the past.')
  }
  if (Number.isNaN(endMs) || endMs - startMs < FLASH_DEAL_MIN_DURATION_MIN * 60_000) {
    throw fail(400, 'BAD_REQUEST', `Campaign duration must be at least ${FLASH_DEAL_MIN_DURATION_MIN} minutes.`)
  }

  target.title = nextTitle
  target.startsAt = new Date(startMs).toISOString()
  target.endsAt = new Date(endMs).toISOString()
  if (body.status && target.status !== 'ACTIVE') target.status = body.status
  target.updatedAt = new Date().toISOString()

  return toSummaryRow(target)
}

export async function addAdminFlashDealItem(campaignId: string, body: AdminFlashDealItemBody): Promise<AdminFlashDealItem> {
  await mockDelay()
  await requireAdmin()
  const records = await ensureStore()
  const campaign = records.find((r) => r.id === campaignId)
  if (!campaign) throw fail(404, 'RESOURCE_NOT_FOUND', 'Flash Deal campaign not found.')
  if (campaign.status === 'ENDED' || campaign.status === 'CANCELLED') {
    throw fail(409, 'CONFLICT', 'Cannot add items to an ended or cancelled campaign.')
  }
  if (campaign.items.some((item) => item.skuId === body.skuId)) {
    throw fail(409, 'CONFLICT', 'This SKU is already included in the campaign.')
  }

  const match = await findSkuById(body.skuId)
  if (!match) throw fail(404, 'RESOURCE_NOT_FOUND', 'Selected SKU was not found.')

  const regularPrice = match.sku.originalPrice && match.sku.originalPrice > match.sku.price ? match.sku.originalPrice : match.sku.price
  const availableQty = Math.max(0, match.sku.availableQuantity)
  if (body.flashPrice <= 0 || body.flashPrice >= regularPrice) {
    throw fail(400, 'BAD_REQUEST', 'Flash price must be lower than the regular price.')
  }
  if (!Number.isInteger(body.quotaQty) || body.quotaQty < 1 || body.quotaQty > availableQty) {
    throw fail(400, 'BAD_REQUEST', `Quota must be between 1 and ${availableQty}.`)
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
  if (!campaign) throw fail(404, 'RESOURCE_NOT_FOUND', 'Flash Deal campaign not found.')
  const item = campaign.items.find((entry) => entry.id === itemId)
  if (!item) throw fail(404, 'RESOURCE_NOT_FOUND', 'Flash Deal item not found.')

  const nextFlashPrice = body.flashPrice ?? item.flashPrice
  const nextQuota = body.quotaQty ?? item.quotaQty
  const nextMaxPerBuyer = body.maxPerBuyer ?? item.maxPerBuyer

  if (nextFlashPrice <= 0 || nextFlashPrice >= item.regularPrice) {
    throw fail(400, 'BAD_REQUEST', 'Flash price must be lower than the regular price.')
  }
  if (!Number.isInteger(nextQuota) || nextQuota < Math.max(1, item.soldQty) || nextQuota > item.availableQty) {
    throw fail(400, 'BAD_REQUEST', `Quota must be between ${Math.max(1, item.soldQty)} and ${item.availableQty}.`)
  }
  if (!Number.isInteger(nextMaxPerBuyer) || nextMaxPerBuyer < 1 || nextMaxPerBuyer > nextQuota) {
    throw fail(400, 'BAD_REQUEST', 'Max per buyer must be between 1 and the item quota.')
  }

  item.flashPrice = nextFlashPrice
  item.quotaQty = nextQuota
  item.maxPerBuyer = nextMaxPerBuyer
  if (body.status) item.status = body.status
  campaign.updatedAt = new Date().toISOString()
  return { ...item }
}

export async function cancelAdminFlashDeal(id: string, reason?: string): Promise<AdminFlashDealCampaign> {
  await mockDelay()
  await requireAdmin()
  const records = await ensureStore()
  const target = records.find((r) => r.id === id)
  if (!target) throw fail(404, 'RESOURCE_NOT_FOUND', 'Flash Deal campaign not found.')
  if (target.status === 'ENDED' || target.status === 'CANCELLED') {
    throw fail(409, 'CONFLICT', 'This campaign is already ended or cancelled.')
  }
  target.status = 'CANCELLED'
  target.cancelReason = reason?.trim() || null
  target.updatedAt = new Date().toISOString()
  return toSummaryRow(target)
}

/** Chỉ dùng cho unit test reset lại dữ liệu trong bộ nhớ */
export function resetAdminFlashDealsMock() {
  store = null
  seq = 100
}
