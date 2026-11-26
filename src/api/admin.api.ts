// Màn Admin gọi BE thật (FE-215, FE-216). Mọi API cần role ADMIN và quyền tương ứng (BE kiểm tra).
import type {
  AdminAuctionBid,
  AdminAuctionExtension,
  AdminAuctionListItem,
  AdminAuctionPage,
  AdminAuctionQuery,
  AdminAuctionSettlement,
  AdminAuctionStatusHistoryItem,
  AdminDashboardStats,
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
  FlashDealInviteResult,
  Auction,
  AdminShopDetail,
  AdminShopQuery,
  AdminUser,
  AdminUserQuery,
  Category,
  CategoryBody,
  MyShop,
  Paginated,
  RemoveAdminFlashDealItemResult,
  SavedCategory,
  UpdateAdminFlashDealItemBody,
  UpdateShopStatusBody,
} from '@/types'
import { toAdminFlashDealRegistration, toRegistrationRules, type RawAdminFlashDealRegistration } from '@/utils/flashDealRegistration'
import { toAuction, type AuctionDetail } from './auction.api'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

// GET /admin/users trả { items, page, limit, total, totalPages } trong data (khác §1.3.B), đổi về { items, meta }
interface UserPage {
  items: AdminUser[]
  page: number
  limit: number
  total: number
  totalPages: number
}

export async function listUsers({ page = 1, limit = 20, ...query }: AdminUserQuery = {}): Promise<Paginated<AdminUser>> {
  const { data } = await http.get<UserPage>(ENDPOINTS.admin.users, { params: { ...query, page, limit } })
  const totalPages = data.totalPages || 1
  return {
    items: data.items,
    meta: {
      page: data.page,
      limit: data.limit,
      totalItems: data.total,
      totalPages,
      hasNextPage: data.page < totalPages,
      hasPrevPage: data.page > 1,
    },
  }
}

export async function getUser(id: string): Promise<AdminUser> {
  const { data } = await http.get<AdminUser>(ENDPOINTS.admin.user(id))
  return data
}

export async function lockUser(id: string): Promise<AdminUser> {
  const { data } = await http.patch<AdminUser>(ENDPOINTS.admin.lockUser(id))
  return data
}

export async function unlockUser(id: string): Promise<AdminUser> {
  const { data } = await http.patch<AdminUser>(ENDPOINTS.admin.unlockUser(id))
  return data
}

export async function assignRole(id: string, roleCode: string): Promise<null> {
  await http.post<unknown>(ENDPOINTS.admin.userRoles(id), { roleCode })
  return null
}

export async function revokeRole(id: string, roleCode: string): Promise<null> {
  await http.delete<null>(ENDPOINTS.admin.userRole(id, roleCode))
  return null
}

// Xoá mềm (BE giữ bản ghi, tài khoản không đăng nhập được nữa)
export async function deleteUser(id: string): Promise<null> {
  await http.delete<null>(ENDPOINTS.admin.user(id))
  return null
}

// ---- Danh mục (NEX-201) ----

interface AdminCategoryNode extends Category {
  children?: AdminCategoryNode[]
}

const sortTree = (nodes: AdminCategoryNode[] = []): Category[] =>
  [...nodes]
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name))
    .map(({ id, name, nameVi, slug, isActive, sortOrder, children }) => ({
      id,
      name,
      nameVi: nameVi ?? null,
      slug,
      isActive: isActive !== false,
      sortOrder,
      children: children?.length ? sortTree(children) : undefined,
    }))

// GET /admin/categories: cả danh mục đang ẩn (isActive = false), khác cây công khai /catalog/categories
export async function getCategoryTree(): Promise<Category[]> {
  const { data } = await http.get<AdminCategoryNode[]>(ENDPOINTS.admin.categories)
  return sortTree(data)
}

export async function createCategory(body: CategoryBody): Promise<SavedCategory> {
  const { data } = await http.post<SavedCategory>(ENDPOINTS.admin.categories, body)
  return data
}

export async function updateCategory(id: string, body: Partial<CategoryBody>): Promise<SavedCategory> {
  const { data } = await http.patch<SavedCategory>(ENDPOINTS.admin.category(id), body)
  return data
}

export async function deleteCategory(id: string): Promise<null> {
  await http.delete<unknown>(ENDPOINTS.admin.category(id))
  return null
}

// GET /admin/dashboard/stats: Thống kê tổng quan sàn cho Admin (STORY-ADM-01, S3)
export async function getDashboardStats(): Promise<AdminDashboardStats> {
  const { data } = await http.get<AdminDashboardStats>(ENDPOINTS.admin.dashboardStats)
  return {
    ...data,
    overview: {
      ...data.overview,
      refundedAmount: Number(data.overview.refundedAmount || 0),
      pendingRefundAmount: Number(data.overview.pendingRefundAmount || 0),
      refundedOrders: Number(data.overview.refundedOrders || 0),
    },
  }
}

// ---- Quản lý Shop trên sàn (AdminShopController, BE 60bad56) ----

interface ShopPage {
  items: MyShop[]
  page: number
  limit: number
  total: number
  totalPages: number
}

const toShop = <T extends MyShop>(raw: T): T => ({
  ...raw,
  ratingAvg: Number(raw.ratingAvg),
  reputationScore: Number(raw.reputationScore),
})

// GET /admin/shops (Permission: SHOP.LIST): ListShopsQueryDto chỉ nhận search, status, page, limit
export async function listShops({ page = 1, limit = 20, search, status }: AdminShopQuery = {}): Promise<Paginated<MyShop>> {
  const { data } = await http.get<ShopPage>(ENDPOINTS.admin.shops, {
    params: { search: search || undefined, status: status || undefined, page, limit },
  })
  const totalPages = data.totalPages || 1
  return {
    items: data.items.map(toShop),
    meta: {
      page: data.page,
      limit: data.limit,
      totalItems: data.total,
      totalPages,
      hasNextPage: data.page < totalPages,
      hasPrevPage: data.page > 1,
    },
  }
}

// GET /admin/shops/:id (Permission: SHOP.VIEW)
export async function getShop(id: string): Promise<AdminShopDetail> {
  const { data } = await http.get<AdminShopDetail>(ENDPOINTS.admin.shop(id))
  return toShop(data)
}

// PATCH /admin/shops/:id/status (Permission: SHOP.UPDATE): trả lại AdminShopDetail sau khi cập nhật
export async function updateShopStatus(id: string, body: UpdateShopStatusBody): Promise<AdminShopDetail> {
  const { data } = await http.patch<AdminShopDetail>(ENDPOINTS.admin.shopStatus(id), body)
  return toShop(data)
}

/** GET /admin/auctions/:idOrCode: chi tiết phiên như GET /auctions/:id + dữ liệu chỉ Admin được xem (không che tên) */
export interface AdminAuctionDetail extends AuctionDetail {
  reservePrice: number
  reserveMet: boolean
  extensionCount: number
  maxExtensions: number
  cancelledBy: string | null
  cancelActorType: string | null
  cancelReason: string | null
  /** Tối đa 100 lượt mới nhất */
  bids: AdminAuctionBid[]
  statusHistory: AdminAuctionStatusHistoryItem[]
  extensions: AdminAuctionExtension[]
  settlement: AdminAuctionSettlement | null
  suspiciousFlags: string[]
}

// GET /admin/auctions (Admin Auction Monitor, quyền AUCTION.ADMIN_LIST): danh sách mọi phiên kèm giá sàn, số lần gia
// hạn, kết quả chốt phiên và khối summary đếm theo trạng thái
export async function listMonitorAuctions({ page = 1, limit = 20, ...query }: AdminAuctionQuery = {}): Promise<AdminAuctionPage> {
  const { data } = await http.get<AdminAuctionPage>(ENDPOINTS.admin.auctions, {
    params: { page, limit, ...query, search: query.search?.trim() || undefined },
  })
  return { ...data, items: data.items.map((item) => toAuction<AdminAuctionListItem>(item)) }
}

// GET /admin/auctions/:idOrCode: lượt đặt giá với tên / email thật, lịch sử trạng thái, các lần gia hạn, settlement
export async function getMonitorAuction(idOrCode: string): Promise<AdminAuctionDetail> {
  const { data } = await http.get<AdminAuctionDetail>(ENDPOINTS.admin.auction(idOrCode))
  return toAuction<AdminAuctionDetail>(data)
}

// POST /admin/auctions/:idOrCode/cancel { reason? } (quyền AUCTION.ADMIN_CANCEL): huỷ mọi phiên trừ đã chốt (SETTLED)
// hoặc đã huỷ. BE trả lại phiên sau khi huỷ (dạng như GET /auctions/:id), báo auction:ended cho người đang xem phòng
export async function cancelAuction(idOrCode: string, reason?: string): Promise<Auction> {
  const { data } = await http.post<Parameters<typeof toAuction>[0]>(ENDPOINTS.admin.cancelAuction(idOrCode), {
    reason: reason?.trim() || undefined,
  })
  return toAuction(data)
}

// ---- Admin Flash Deals (FE-FD-03, BE-FD-03: FLASH_DEAL.LIST / MANAGE / CANCEL) ----

type NumberLike = number | string | null | undefined

interface RawAdminFlashDealCampaign extends Omit<AdminFlashDealCampaign, 'itemCount' | 'totalQuota' | 'totalSold'> {
  itemCount?: NumberLike
  itemsCount?: NumberLike
  totalQuota?: NumberLike
  totalSold?: NumberLike
}

interface RawAdminFlashDealItem
  extends Omit<AdminFlashDealItem, 'regularPrice' | 'availableQty' | 'flashPrice' | 'quotaQty' | 'soldQty' | 'maxPerBuyer'> {
  regularPrice?: NumberLike
  originalPrice?: NumberLike
  availableQty?: NumberLike
  availableQuantity?: NumberLike
  flashPrice: NumberLike
  quotaQty: NumberLike
  soldQty?: NumberLike
  maxPerBuyer: NumberLike
  variantAttributes?: Record<string, string> | null
}

interface RawAdminFlashDealPage {
  items: RawAdminFlashDealCampaign[]
  summary?: Partial<AdminFlashDealSummary>
  activeCount?: NumberLike
  scheduledCount?: NumberLike
  endedCount?: NumberLike
  cancelledCount?: NumberLike
  draftCount?: NumberLike
  totalItems?: NumberLike
  totalSold?: NumberLike
  page?: number
  limit?: number
  total?: number
  totalPages?: number
}

const toAdminFlashDealCampaign = (raw: RawAdminFlashDealCampaign): AdminFlashDealCampaign => ({
  ...raw,
  itemCount: Number(raw.itemCount ?? raw.itemsCount ?? 0),
  totalQuota: Number(raw.totalQuota ?? 0),
  totalSold: Number(raw.totalSold ?? 0),
  cancelReason: raw.cancelReason ?? null,
  // Luật đăng ký của seller (BE-FDR-03): BE chưa gửi thì để trống, đợt chạy như cũ (admin tự thêm SKU)
  ...('registrationOpensAt' in raw ? toRegistrationRules(raw) : {}),
})

const toAdminFlashDealItem = (raw: RawAdminFlashDealItem): AdminFlashDealItem => {
  const variantFromAttrs = raw.variantAttributes
    ? Object.values(raw.variantAttributes)
        .filter((v) => v && v.trim().toLowerCase() !== 'default')
        .join(' / ')
    : ''
  return {
    id: raw.id,
    campaignId: raw.campaignId,
    skuId: raw.skuId,
    skuCode: raw.skuCode ?? '',
    productId: raw.productId ?? '',
    productName: raw.productName ?? 'Product',
    productSlug: raw.productSlug ?? '',
    imageUrl: raw.imageUrl ?? '',
    variantLabel: raw.variantLabel || variantFromAttrs || undefined,
    regularPrice: Number(raw.regularPrice ?? raw.originalPrice ?? 0),
    availableQty: Math.max(0, Number(raw.availableQty ?? raw.availableQuantity ?? 0)),
    flashPrice: Number(raw.flashPrice),
    quotaQty: Math.max(0, Number(raw.quotaQty)),
    soldQty: Math.max(0, Number(raw.soldQty ?? 0)),
    maxPerBuyer: Math.max(1, Number(raw.maxPerBuyer)),
    status: raw.status ?? 'ACTIVE',
  }
}

export async function listAdminFlashDeals({ page = 1, limit = 20, status, search }: AdminFlashDealQuery = {}): Promise<AdminFlashDealPage> {
  const { data } = await http.get<RawAdminFlashDealPage>(ENDPOINTS.admin.flashDeals, {
    params: {
      page,
      limit,
      status: status && status !== 'ALL' ? status : undefined,
      search: search?.trim() || undefined,
    },
  })
  const items = (data.items ?? []).map(toAdminFlashDealCampaign)
  const total = Number(data.total ?? items.length)
  const safeLimit = Number(data.limit ?? limit) || limit
  const totalPages = Number(data.totalPages ?? Math.max(1, Math.ceil(total / safeLimit)))
  const s = data.summary
  const summary: AdminFlashDealSummary = {
    activeCount: Number(s?.activeCount ?? data.activeCount ?? 0),
    scheduledCount: Number(s?.scheduledCount ?? data.scheduledCount ?? 0),
    endedCount: Number(s?.endedCount ?? data.endedCount ?? 0),
    cancelledCount:
      s?.cancelledCount != null || data.cancelledCount != null
        ? Number(s?.cancelledCount ?? data.cancelledCount)
        : undefined,
    draftCount: s?.draftCount != null || data.draftCount != null ? Number(s?.draftCount ?? data.draftCount) : undefined,
    totalItems: Number(s?.totalItems ?? data.totalItems ?? 0),
    totalSold: Number(s?.totalSold ?? data.totalSold ?? 0),
  }
  return {
    items,
    summary,
    page: Number(data.page ?? page),
    limit: safeLimit,
    total,
    totalPages,
  }
}

export async function getAdminFlashDeal(id: string): Promise<AdminFlashDealCampaignDetail> {
  const { data } = await http.get<RawAdminFlashDealCampaign & { items?: RawAdminFlashDealItem[] }>(ENDPOINTS.admin.flashDeal(id))
  return {
    ...toAdminFlashDealCampaign(data),
    items: (data.items ?? []).map(toAdminFlashDealItem),
  }
}

export async function createAdminFlashDeal(body: AdminFlashDealCampaignBody): Promise<AdminFlashDealCampaign> {
  const { data } = await http.post<RawAdminFlashDealCampaign>(ENDPOINTS.admin.flashDeals, body)
  return toAdminFlashDealCampaign(data)
}

export async function updateAdminFlashDeal(
  id: string,
  body: Partial<AdminFlashDealCampaignBody>,
): Promise<AdminFlashDealCampaign> {
  const { data } = await http.patch<RawAdminFlashDealCampaign>(ENDPOINTS.admin.flashDeal(id), body)
  return toAdminFlashDealCampaign(data)
}

export async function addAdminFlashDealItem(campaignId: string, body: AdminFlashDealItemBody): Promise<AdminFlashDealItem> {
  const { data } = await http.post<RawAdminFlashDealItem>(ENDPOINTS.admin.flashDealItems(campaignId), body)
  return toAdminFlashDealItem(data)
}

export async function updateAdminFlashDealItem(
  campaignId: string,
  itemId: string,
  body: UpdateAdminFlashDealItemBody,
): Promise<AdminFlashDealItem> {
  const { data } = await http.patch<RawAdminFlashDealItem>(ENDPOINTS.admin.flashDealItem(campaignId, itemId), body)
  return toAdminFlashDealItem(data)
}

export async function removeAdminFlashDealItem(
  campaignId: string,
  itemId: string,
): Promise<RemoveAdminFlashDealItemResult> {
  const { data } = await http.delete<RemoveAdminFlashDealItemResult>(ENDPOINTS.admin.flashDealItem(campaignId, itemId))
  return data
}

export async function cancelAdminFlashDeal(id: string): Promise<AdminFlashDealCampaign> {
  const { data } = await http.post<RawAdminFlashDealCampaign>(ENDPOINTS.admin.cancelFlashDeal(id))
  return toAdminFlashDealCampaign(data)
}

// ---- Duyệt đăng ký Flash Deal của seller (kế hoạch 23/11, BE-FDR-03) ----

// Gửi FLASH_DEAL_INVITATION cho seller đủ điều kiện; bấm lại không gửi trùng (BE chống trùng theo sourceEventId)
export async function inviteFlashDealSellers(campaignId: string): Promise<FlashDealInviteResult> {
  const { data } = await http.post<{ invited: number | string; invitedAt: string }>(ENDPOINTS.admin.flashDealInvite(campaignId))
  return { invited: Number(data.invited), invitedAt: data.invitedAt }
}

export async function listAdminFlashDealRegistrations(
  campaignId: string,
  { page = 1, limit = 20, status }: AdminFlashDealRegistrationQuery = {},
): Promise<Paginated<AdminFlashDealRegistration>> {
  const { data } = await http.get<{ items: RawAdminFlashDealRegistration[]; page: number; limit: number; total: number; totalPages: number }>(
    ENDPOINTS.admin.flashDealRegistrations(campaignId),
    { params: { page, limit, status: status && status !== 'ALL' ? status : undefined } },
  )
  return {
    items: (data.items ?? []).map(toAdminFlashDealRegistration),
    meta: {
      page: data.page,
      limit: data.limit,
      totalItems: data.total,
      totalPages: data.totalPages,
      hasNextPage: data.page < data.totalPages,
      hasPrevPage: data.page > 1,
    },
  }
}

// Duyệt = BE tạo flash_deal_items bằng đúng luật của addItem; lỗi luật (vd hết kho) thì đăng ký vẫn chờ duyệt
export async function approveAdminFlashDealRegistration(campaignId: string, registrationId: string): Promise<AdminFlashDealRegistration> {
  const { data } = await http.post<RawAdminFlashDealRegistration>(ENDPOINTS.admin.approveFlashDealRegistration(campaignId, registrationId))
  return toAdminFlashDealRegistration(data)
}

export async function rejectAdminFlashDealRegistration(
  campaignId: string,
  registrationId: string,
  reason: string,
): Promise<AdminFlashDealRegistration> {
  const { data } = await http.post<RawAdminFlashDealRegistration>(ENDPOINTS.admin.rejectFlashDealRegistration(campaignId, registrationId), {
    reason,
  })
  return toAdminFlashDealRegistration(data)
}
