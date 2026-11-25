import type { Resources } from '@/locales/en'
import type { Role } from '@/types'
import { ROLES } from './business'
import { ROUTES } from './routes'

// Các khu nhân viên dùng StaffLayout (FE-301): ai được vào và menu bên trái.
// Mỗi khu chỉ cho đúng 1 role (Admin không vào Seller Hub / Support desk), không gộp quyền giữa các khu.
// Trang chưa làm vẫn có mục, mở ra là Coming soon.
// Chữ hiển thị nằm trong từ điển layout: tên khu = staffAreas.<khu>, tên mục menu = staffMenu.<labelKey>.

export type StaffArea = 'seller' | 'admin' | 'support'

export type StaffMenuKey = keyof Resources['layout']['staffMenu']

export interface StaffMenuItem {
  to: string
  icon: string
  labelKey: StaffMenuKey
  /** Chỉ sáng khi đúng đường dẫn này (mục tổng quan), không sáng ở trang con */
  end?: boolean
  /** Chỉ hiện với các role này; bỏ trống = ai vào được khu đều thấy */
  roles?: readonly Role[]
}

export interface StaffAreaConfig {
  /** Trang mở ra khi bấm vào khu (link trên Header, menu tài khoản) */
  home: string
  icon: string
  roles: readonly Role[]
  menu: StaffMenuItem[]
}

export const STAFF_AREAS: Record<StaffArea, StaffAreaConfig> = {
  seller: {
    home: ROUTES.seller,
    icon: 'storefront',
    roles: [ROLES.SELLER],
    menu: [
      { to: ROUTES.seller, icon: 'dashboard', labelKey: 'dashboard', end: true },
      { to: ROUTES.sellerProducts, icon: 'sell', labelKey: 'products' },
      { to: ROUTES.sellerInventory, icon: 'inventory_2', labelKey: 'inventory' },
      { to: ROUTES.sellerShop, icon: 'storefront', labelKey: 'shopProfile' },
      { to: ROUTES.sellerAuctions, icon: 'gavel', labelKey: 'auctions' },
      { to: ROUTES.sellerFlashDeals, icon: 'bolt', labelKey: 'flashDeals' },
      { to: ROUTES.sellerOrders, icon: 'receipt_long', labelKey: 'orders' },
      { to: ROUTES.sellerMessages, icon: 'chat', labelKey: 'messages' },
    ],
  },
  admin: {
    home: ROUTES.admin,
    icon: 'shield',
    roles: [ROLES.ADMIN],
    menu: [
      { to: ROUTES.admin, icon: 'dashboard', labelKey: 'dashboard', end: true },
      { to: ROUTES.adminUsers, icon: 'person', labelKey: 'users' },
      { to: ROUTES.adminShops, icon: 'storefront', labelKey: 'shops' },
      { to: ROUTES.adminCategories, icon: 'category', labelKey: 'categories' },
      { to: ROUTES.adminAuctions, icon: 'gavel', labelKey: 'auctions' },
      { to: ROUTES.adminFlashDeals, icon: 'bolt', labelKey: 'flashDeals' },
    ],
  },
  support: {
    home: ROUTES.support,
    icon: 'support_agent',
    roles: [ROLES.STAFF],
    menu: [
      { to: ROUTES.supportOrders, icon: 'receipt_long', labelKey: 'orders' },
      { to: ROUTES.supportRefunds, icon: 'payments', labelKey: 'refunds' },
      { to: ROUTES.supportDisputes, icon: 'support_agent', labelKey: 'disputes' },
    ],
  },
}

/**
 * Trang mở ra ngay sau khi đăng nhập (popup và trang /login), khi người dùng KHÔNG bị chặn ở trang nào trước đó
 * (bị chặn thì quay lại đúng trang đó). Admin vào thẳng Admin console; mọi role khác về Home mua sắm
 * (Seller, Support vẫn là người mua, vào khu làm việc bằng link trên Header).
 */
export const afterLoginPath = (roles: readonly Role[] = []) => (roles.includes(ROLES.ADMIN) ? ROUTES.admin : ROUTES.home)

/** Tài khoản nhân viên sàn (Admin, Support): không mở shop, mỗi role tách riêng */
export const isStaffAccount = (roles: readonly Role[] = []) => roles.includes(ROLES.ADMIN) || roles.includes(ROLES.STAFF)

/** Ai được mời mở shop ("Sell on Nexus"): chưa là SELLER và không phải tài khoản nhân viên */
export const canOpenShop = (roles: readonly Role[] = []) => !roles.includes(ROLES.SELLER) && !isStaffAccount(roles)

/** Các khu nhân viên tài khoản này vào được, theo thứ tự Seller → Support → Admin */
export function staffAreasOf(roles: readonly Role[] = []): StaffArea[] {
  return (['seller', 'support', 'admin'] as StaffArea[]).filter((key) => STAFF_AREAS[key].roles.some((r) => roles.includes(r)))
}
