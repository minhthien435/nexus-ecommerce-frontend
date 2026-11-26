// Mock màn Admin (FE-215, FE-216). Cùng tên hàm, tham số và kiểu trả về với admin.api.ts.
// Luật giống BE: chỉ ADMIN gọi được; không khoá / xoá / bỏ quyền ADMIN của admin cuối cùng;
// không khoá / mở khoá tài khoản SUSPENDED; danh mục tối đa 3 cấp; không xoá danh mục còn con hoặc còn sản phẩm.
import type {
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
  Role,
  SavedCategory,
  UpdateShopStatusBody,
} from '@/types'
import { ApiError } from '../client/errors'
import { getAuction } from './auction.mock'
// Admin Auction Monitor (FE-ADM-01): tách file riêng cho gọn, export lại để adminApi có đủ hàm như admin.api.ts
export { getMonitorAuction, listMonitorAuctions } from './adminAuctions.mock'
// Admin Flash Deals (FE-FD-03): tách file riêng, export lại để adminApi có đủ hàm như admin.api.ts
export {
  addAdminFlashDealItem,
  approveAdminFlashDealRegistration,
  cancelAdminFlashDeal,
  inviteFlashDealSellers,
  listAdminFlashDealRegistrations,
  rejectAdminFlashDealRegistration,
  createAdminFlashDeal,
  getAdminFlashDeal,
  listAdminFlashDeals,
  removeAdminFlashDealItem,
  updateAdminFlashDeal,
  updateAdminFlashDealItem,
} from './adminFlashDeals.mock'
import { allCategories, normalizeText } from './catalogData'
import { paginate } from './query'
import { currentUser } from './session'
import { allShops, findShop, saveShop, toMine, type ShopRecord } from './shopData'
import { mockDelay, resource, type UserRecord } from './store'

const users = resource('users')
const categories = resource('categories')

const ROLE_CODES: Role[] = ['BUYER', 'SELLER', 'STAFF', 'ADMIN']

const fail = (statusCode: number, errorCode: string, message: string) => new ApiError({ statusCode, errorCode, message })

async function requireAdmin() {
  const me = await currentUser()
  if (!me.roles.includes('ADMIN')) throw fail(403, 'FORBIDDEN', 'You do not have permission to do this.')
  return me
}

const toAdminUser = (u: UserRecord): AdminUser => ({
  id: u.id,
  email: u.email,
  phone: u.phoneNumber || null,
  fullName: u.fullName,
  identityNumber: u.identityNumber,
  gender: u.gender,
  address: u.address,
  dateOfBirth: u.dateOfBirth,
  status: u.status,
  roles: u.roles,
  createdAt: u.createdAt,
  updatedAt: u.createdAt,
})

async function findUser(id: string) {
  const user = await users.get(id)
  if (!user) throw fail(404, 'RESOURCE_NOT_FOUND', 'User not found')
  return user
}

// BE: "The last active administrator is protected"
async function ensureNotLastAdmin(user: UserRecord) {
  if (!user.roles.includes('ADMIN')) return
  const activeAdmins = (await users.all()).filter((u) => u.roles.includes('ADMIN') && u.status === 'ACTIVE')
  if (activeAdmins.length <= 1) throw fail(409, 'CONFLICT', 'The last active administrator is protected')
}

// GET /admin/users?search&status&role&page&limit&sortBy&sortOrder
export async function listUsers({
  search,
  status,
  role,
  sortBy = 'fullName',
  sortOrder = 'ASC',
  page = 1,
  limit = 20,
}: AdminUserQuery = {}): Promise<Paginated<AdminUser>> {
  await mockDelay()
  await requireAdmin()
  const words = normalizeText(search ?? '').trim()
  let list = (await users.all()).map(toAdminUser)
  if (words) list = list.filter((u) => normalizeText(`${u.fullName} ${u.email} ${u.phone ?? ''}`).includes(words))
  if (status) list = list.filter((u) => u.status === status)
  if (role) list = list.filter((u) => u.roles.includes(role))
  const direction = sortOrder === 'DESC' ? -1 : 1
  list.sort((a, b) => String(a[sortBy]).localeCompare(String(b[sortBy])) * direction)
  return paginate(list, { page, limit })
}

export async function getUser(id: string): Promise<AdminUser> {
  await mockDelay()
  await requireAdmin()
  return toAdminUser(await findUser(id))
}

export async function lockUser(id: string): Promise<AdminUser> {
  await mockDelay()
  await requireAdmin()
  const user = await findUser(id)
  if (user.status === 'SUSPENDED') throw fail(409, 'CONFLICT', 'Suspended users cannot be locked')
  await ensureNotLastAdmin(user)
  return toAdminUser((await users.update(id, { status: 'LOCKED' }))!)
}

export async function unlockUser(id: string): Promise<AdminUser> {
  await mockDelay()
  await requireAdmin()
  const user = await findUser(id)
  if (user.status === 'SUSPENDED') throw fail(409, 'CONFLICT', 'Suspended users cannot be unlocked')
  return toAdminUser((await users.update(id, { status: 'ACTIVE', lockedUntil: null }))!)
}

export async function assignRole(id: string, roleCode: string): Promise<null> {
  await mockDelay()
  await requireAdmin()
  const user = await findUser(id)
  const role = roleCode.toUpperCase() as Role
  if (!ROLE_CODES.includes(role)) throw fail(404, 'RESOURCE_NOT_FOUND', 'Role not found')
  if (!user.roles.includes(role)) await users.update(id, { roles: [...user.roles, role] })
  return null
}

export async function revokeRole(id: string, roleCode: string): Promise<null> {
  await mockDelay()
  await requireAdmin()
  const user = await findUser(id)
  const role = roleCode.toUpperCase() as Role
  if (!user.roles.includes(role)) throw fail(404, 'RESOURCE_NOT_FOUND', 'User role not found')
  if (role === 'ADMIN') await ensureNotLastAdmin(user)
  await users.update(id, { roles: user.roles.filter((r) => r !== role) })
  return null
}

export async function deleteUser(id: string): Promise<null> {
  await mockDelay()
  const me = await requireAdmin()
  const user = await findUser(id)
  if (user.id === me.id) throw fail(409, 'CONFLICT', 'You cannot delete your own account')
  await ensureNotLastAdmin(user)
  await users.remove(id)
  return null
}

// ---- Danh mục: seed lưu dạng cây (mỗi bản ghi là 1 danh mục gốc kèm children) ----

const slugify = (text: string) =>
  normalizeText(text)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const flatten = (nodes: Category[], depth = 1, parentId: string | null = null): { node: Category; depth: number; parentId: string | null }[] =>
  nodes.flatMap((node) => [{ node, depth, parentId }, ...flatten(node.children ?? [], depth + 1, node.id)])

const treeDepth = (node: Category): number => 1 + Math.max(0, ...(node.children ?? []).map(treeDepth))

// Ghi lại cả cây: xoá các gốc cũ rồi tạo lại theo thứ tự (create giữ nguyên id có sẵn trong dữ liệu)
async function saveTree(tree: Category[]) {
  for (const root of await categories.all()) await categories.remove(root.id)
  for (const root of tree) await categories.create(root)
}

function detach(tree: Category[], id: string): { tree: Category[]; node: Category | null } {
  let found: Category | null = null
  const walk = (nodes: Category[]): Category[] =>
    nodes
      .filter((n) => {
        if (n.id === id) found = n
        return n.id !== id
      })
      .map((n) => (n.children ? { ...n, children: walk(n.children) } : n))
  const next = walk(tree)
  return { tree: next, node: found }
}

function attach(tree: Category[], node: Category, parentId: string | null): Category[] {
  if (!parentId) return [...tree, node]
  return tree.map((n) =>
    n.id === parentId
      ? { ...n, children: [...(n.children ?? []), node] }
      : n.children
        ? { ...n, children: attach(n.children, node, parentId) }
        : n,
  )
}

function validateParent(tree: Category[], parentId: string | null | undefined, subtreeDepth: number, selfId?: string) {
  if (!parentId) return
  const parent = flatten(tree).find((x) => x.node.id === parentId)
  if (!parent) throw fail(404, 'RESOURCE_NOT_FOUND', 'The parent category no longer exists.')
  const self = selfId ? flatten(tree).find((x) => x.node.id === selfId) : undefined
  // Cha mới không được là chính nó hoặc con / cháu của nó
  if (self && flatten([self.node]).some((d) => d.node.id === parentId)) {
    throw fail(400, 'BAD_REQUEST', 'A category cannot be moved under one of its own sub-categories.')
  }
  if (parent.depth + subtreeDepth > 3) throw fail(400, 'BAD_REQUEST', 'Categories can only be 3 levels deep.')
}

function ensureUniqueSlug(tree: Category[], slug: string, selfId?: string) {
  if (flatten(tree).some((x) => x.node.slug === slug && x.node.id !== selfId)) {
    throw fail(409, 'CONFLICT', `The slug "${slug}" is already used by another category.`)
  }
}

// GET /admin/categories: cả danh mục đang ẩn
export async function getCategoryTree(): Promise<Category[]> {
  await mockDelay()
  await requireAdmin()
  const withFlags = (nodes: Category[]): Category[] =>
    nodes.map((n) => ({ ...n, isActive: n.isActive !== false, children: n.children?.length ? withFlags(n.children) : undefined }))
  return withFlags(await allCategories())
}

export async function createCategory(body: CategoryBody): Promise<SavedCategory> {
  await mockDelay()
  await requireAdmin()
  const name = body.name?.trim()
  if (!name) throw new ApiError({ statusCode: 400, errorCode: 'VALIDATION_ERROR', message: 'Invalid input data', errors: [{ field: 'name', rule: 'required', message: 'Please enter a category name.' }] })
  const tree = await allCategories()
  validateParent(tree, body.parentId, 1)
  const slug = body.slug?.trim() || slugify(name)
  ensureUniqueSlug(tree, slug)
  const node: Category = { id: `cat-${crypto.randomUUID().slice(0, 8)}`, name, nameVi: body.nameVi?.trim() || null, slug, isActive: body.isActive ?? true, sortOrder: body.sortOrder }
  await saveTree(attach(tree, node, body.parentId ?? null))
  return { ...node, parentId: body.parentId ?? null }
}

export async function updateCategory(id: string, body: Partial<CategoryBody>): Promise<SavedCategory> {
  await mockDelay()
  await requireAdmin()
  const tree = await allCategories()
  const current = flatten(tree).find((x) => x.node.id === id)
  if (!current) throw fail(404, 'RESOURCE_NOT_FOUND', 'This category no longer exists. Please reload the page.')
  const slug = body.slug !== undefined ? body.slug.trim() || slugify(body.name ?? current.node.name) : current.node.slug
  ensureUniqueSlug(tree, slug, id)
  const updated: Category = {
    ...current.node,
    ...(body.name !== undefined && { name: body.name.trim() }),
    ...(body.nameVi !== undefined && { nameVi: body.nameVi?.trim() || null }),
    ...(body.isActive !== undefined && { isActive: body.isActive }),
    ...(body.sortOrder !== undefined && { sortOrder: body.sortOrder }),
    slug,
  }
  const moving = body.parentId !== undefined && (body.parentId ?? null) !== current.parentId
  if (moving) validateParent(tree, body.parentId, treeDepth(current.node), id)
  const { tree: without } = detach(tree, id)
  const parentId = moving ? (body.parentId ?? null) : current.parentId
  // Giữ nguyên vị trí khi chỉ đổi tên: gắn lại đúng chỗ cũ
  const next = moving ? attach(without, updated, parentId) : replaceNode(tree, updated)
  await saveTree(next)
  return { ...updated, parentId }
}

const replaceNode = (tree: Category[], node: Category): Category[] =>
  tree.map((n) => (n.id === node.id ? node : n.children ? { ...n, children: replaceNode(n.children, node) } : n))

export async function deleteCategory(id: string): Promise<null> {
  await mockDelay()
  await requireAdmin()
  const tree = await allCategories()
  const current = flatten(tree).find((x) => x.node.id === id)
  if (!current) throw fail(404, 'RESOURCE_NOT_FOUND', 'This category no longer exists. Please reload the page.')
  const children = current.node.children?.length ?? 0
  if (children > 0) throw fail(409, 'CONFLICT', `This category still has ${children} sub-categor${children === 1 ? 'y' : 'ies'}. Delete them first.`)
  const products = (await resource('products').all()).filter((p) => p.categoryId === id).length
  if (products > 0) throw fail(409, 'CONFLICT', `This category still has ${products} product(s). Move or remove them first.`)
  await saveTree(detach(tree, id).tree)
  return null
}

// GET /admin/dashboard/stats: Mock số liệu tổng quan
export async function getDashboardStats(): Promise<AdminDashboardStats> {
  await mockDelay()
  await requireAdmin()
  return {
    overview: {
      totalRevenue: '1254800000',
      refundedAmount: 18500000,
      pendingRefundAmount: 4200000,
      refundedOrders: 3,
      totalOrders: 158,
      successfulOrders: 142,
      pendingOrders: 11,
      cancelledOrders: 5,
      totalProducts: 48,
      activeProducts: 42,
      inactiveProducts: 6,
      totalSkus: 120,
      totalCategories: 18,
      totalUsers: 95,
      activeUsers: 91,
      suspendedUsers: 4,
      totalInventoryItems: 120,
      outOfStockCount: 3,
      lowStockCount: 8,
    },
    paymentBreakdown: [
      { method: 'COD', count: 98, totalAmount: '782000000' },
      { method: 'PAYOS', count: 60, totalAmount: '472800000' },
    ],
    categoryBreakdown: [
      { id: 'cat-1', name: 'Electronics & Computers', count: 18 },
      { id: 'cat-2', name: 'Home & Kitchen', count: 12 },
      { id: 'cat-3', name: 'Audio & Headphones', count: 8 },
      { id: 'cat-4', name: 'Fashion & Watches', count: 6 },
    ],
    recentUsers: [
      {
        id: 'usr-1',
        email: 'hoang.leminh9012k6@gmail.com',
        fullName: 'Lê Minh Hoàng',
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
        roles: ['BUYER', 'ADMIN'],
      },
      {
        id: 'usr-2',
        email: 'seller.demo@nexus.vn',
        fullName: 'Nexus Demo Seller',
        status: 'ACTIVE',
        createdAt: new Date(Date.now() - 3600000).toISOString(),
        roles: ['BUYER', 'SELLER'],
      },
    ],
    recentProducts: [
      {
        id: 'prod-1',
        name: 'Bàn phím cơ không dây Nexus Pro',
        slug: 'keychron-q1-pro-75',
        status: 'ACTIVE',
        brand: 'Nexus Gear',
        imageUrl: '/mock-images/mechanical-keyboard-75.jpg',
        shopName: 'Nexus Official',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'prod-2',
        name: 'Tai nghe Chống ồn Không dây Studio',
        slug: null,
        status: 'DRAFT',
        brand: 'AudioTech',
        imageUrl: null,
        shopName: null,
        createdAt: new Date(Date.now() - 7200000).toISOString(),
      },
    ],
    recentOrders: [
      {
        id: 'ord-001',
        orderNumber: 'ORD-20261027-001',
        status: 'DELIVERED',
        total: '3450000',
        currency: 'VND',
        paymentMethod: 'PAYOS',
        buyerName: 'Hải Nguyên Trần',
        buyerEmail: 'hainguyen1182005@gmail.com',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'ord-002',
        orderNumber: 'ORD-20261027-002',
        status: 'PROCESSING',
        total: '1250000',
        currency: 'VND',
        paymentMethod: 'COD',
        buyerName: 'Thanh Thảo',
        buyerEmail: 'ngthao2056@gmail.com',
        createdAt: new Date(Date.now() - 1800000).toISOString(),
      },
      {
        id: 'ord-003',
        orderNumber: 'ORD-20261027-003',
        status: 'PAID',
        total: '45000000',
        currency: 'VND',
        paymentMethod: 'PAYOS',
        buyerName: 'Công Thành',
        buyerEmail: 'nhocthanh1809@gmail.com',
        createdAt: new Date(Date.now() - 7200000).toISOString(),
      },
    ],
    systemHealth: {
      status: 'HEALTHY',
      database: 'ONLINE',
      serverUptime: 86400,
      nodeVersion: 'v20.12.0',
      timestamp: new Date().toISOString(),
    },
  }
}

// ---- Quản lý Shop trên sàn (AdminShopController, BE 60bad56) ----

async function toAdminShopDetail(shop: ShopRecord): Promise<AdminShopDetail> {
  const owner = await users.get(shop.sellerId)
  return {
    ...toMine(shop),
    seller: owner
      ? {
          id: owner.id,
          fullName: owner.fullName,
          email: owner.email,
          phone: owner.phoneNumber || shop.phone || null,
          status: owner.status,
        }
      : {
          id: shop.sellerId,
          fullName: `${shop.name} Owner`,
          email: shop.email ?? `${shop.slug}@seller.nexus.vn`,
          phone: shop.phone,
          status: 'ACTIVE',
        },
  }
}

// GET /admin/shops?search&status&page&limit
export async function listShops({ search, status, page = 1, limit = 20 }: AdminShopQuery = {}): Promise<Paginated<MyShop>> {
  await mockDelay()
  await requireAdmin()
  const words = normalizeText(search ?? '').trim()
  let list = allShops().map(toMine)
  if (words) {
    list = list.filter((s) => normalizeText(`${s.name} ${s.slug} ${s.email ?? ''} ${s.phone}`).includes(words))
  }
  if (status) list = list.filter((s) => s.status === status)
  list.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id))
  return paginate(list, { page, limit })
}

// GET /admin/shops/:id
export async function getShop(id: string): Promise<AdminShopDetail> {
  await mockDelay()
  await requireAdmin()
  const shop = findShop(id)
  if (!shop) throw fail(404, 'RESOURCE_NOT_FOUND', 'Shop not found')
  return toAdminShopDetail(shop)
}

// PATCH /admin/shops/:id/status
export async function updateShopStatus(id: string, body: UpdateShopStatusBody): Promise<AdminShopDetail> {
  await mockDelay()
  await requireAdmin()
  const shop = findShop(id)
  if (!shop) throw fail(404, 'RESOURCE_NOT_FOUND', 'Shop not found')
  const reason = body.reason?.trim()
  if (!reason) {
    throw new ApiError({
      statusCode: 400,
      errorCode: 'VALIDATION_ERROR',
      message: 'Please provide a reason for changing the shop status.',
      errors: [{ field: 'reason', rule: 'minLength', message: 'Reason is required (1–500 characters).' }],
    })
  }
  if (shop.status === body.status) throw fail(409, 'CONFLICT', 'Shop already has this status')
  // Giống BE e3d1496: lưu lý do + giờ đổi (seller thấy ở Shop profile, BE còn gửi email)
  const at = new Date().toISOString()
  const saved = saveShop({
    ...shop,
    status: body.status,
    statusReason: reason,
    statusChangedAt: at,
    updatedAt: at,
  })
  return toAdminShopDetail(saved)
}

// Như BE AdminAuctionController: huỷ mọi phiên trừ đã chốt (SETTLED) hoặc đã huỷ; lý do tuỳ chọn, tối đa 500 ký tự
export async function cancelAuction(idOrCode: string, reason?: string): Promise<Auction> {
  await mockDelay()
  await requireAdmin()
  if (reason && reason.trim().length > 500) throw fail(400, 'VALIDATION_ERROR', 'Reason must be at most 500 characters')
  const auctions = resource('auctions')
  const record = (await auctions.all()).find((a) => a.id === idOrCode || a.code === idOrCode)
  if (!record) throw fail(404, 'AUCTION_NOT_FOUND', 'Auction not found')
  if (record.status === 'SETTLED' || record.status === 'CANCELLED')
    throw fail(409, 'AUCTION_CANNOT_CANCEL', 'This auction can no longer be cancelled')
  await auctions.update(record.id, { status: 'CANCELLED' })
  const { recentBids: _bids, description: _description, images: _images, specs: _specs, media360: _media, ...auction } =
    await getAuction(record.id)
  return auction
}
