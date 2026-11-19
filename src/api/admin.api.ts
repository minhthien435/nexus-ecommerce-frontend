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
  Auction,
  AdminShopDetail,
  AdminShopQuery,
  AdminUser,
  AdminUserQuery,
  Category,
  CategoryBody,
  MyShop,
  Paginated,
  SavedCategory,
  UpdateShopStatusBody,
} from '@/types'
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
    .map(({ id, name, slug, isActive, sortOrder, children }) => ({
      id,
      name,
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
