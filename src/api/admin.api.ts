// Màn Admin gọi BE thật (FE-215, FE-216). Mọi API cần role ADMIN và quyền tương ứng (BE kiểm tra).
import type { AdminDashboardStats, AdminUser, AdminUserQuery, Category, CategoryBody, Paginated, SavedCategory } from '@/types'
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

// GET /admin/dashboard/stats: Thống kê tổng quan sàn cho Admin (STORY-ADM-01)
export async function getDashboardStats(): Promise<AdminDashboardStats> {
  const { data } = await http.get<AdminDashboardStats>(ENDPOINTS.admin.dashboardStats)
  return data
}
