import type { Role } from '@/types'
import { ROLES } from './business'
import { ROUTES } from './routes'

// Các khu nhân viên dùng StaffLayout (FE-301): ai được vào và menu bên trái.
// Mỗi khu chỉ cho đúng 1 role (Admin không vào Seller Hub / Support desk), không gộp quyền giữa các khu.
// Trang chưa làm vẫn có mục, mở ra là Coming soon.

export type StaffArea = 'seller' | 'admin' | 'support'

export interface StaffMenuItem {
  to: string
  icon: string
  label: string
  /** Chỉ sáng khi đúng đường dẫn này (mục tổng quan), không sáng ở trang con */
  end?: boolean
  /** Chỉ hiện với các role này; bỏ trống = ai vào được khu đều thấy */
  roles?: readonly Role[]
}

export interface StaffAreaConfig {
  label: string
  /** Trang mở ra khi bấm vào khu (link trên Header, menu tài khoản) */
  home: string
  icon: string
  roles: readonly Role[]
  menu: StaffMenuItem[]
}

export const STAFF_AREAS: Record<StaffArea, StaffAreaConfig> = {
  seller: {
    label: 'Seller Hub',
    home: ROUTES.seller,
    icon: 'storefront',
    roles: [ROLES.SELLER],
    menu: [
      { to: ROUTES.sellerProducts, icon: 'sell', label: 'Products' },
      { to: ROUTES.sellerInventory, icon: 'inventory_2', label: 'Inventory' },
      { to: ROUTES.sellerShop, icon: 'storefront', label: 'Shop profile' },
      { to: ROUTES.sellerAuctions, icon: 'gavel', label: 'Auctions' },
      { to: ROUTES.sellerFlashDeals, icon: 'bolt', label: 'Flash deals' },
      { to: ROUTES.sellerOrders, icon: 'receipt_long', label: 'Orders' },
      { to: ROUTES.sellerMessages, icon: 'chat', label: 'Messages' },
    ],
  },
    admin: {
    label: 'Admin console',
    home: ROUTES.admin,
    icon: 'shield',
    roles: [ROLES.ADMIN],
    menu: [
      { to: ROUTES.admin, icon: 'dashboard', label: 'Dashboard', end: true },
      { to: ROUTES.adminUsers, icon: 'person', label: 'Users' },
      { to: ROUTES.adminShops, icon: 'storefront', label: 'Shops' },
      { to: ROUTES.adminCategories, icon: 'category', label: 'Categories' },
      { to: ROUTES.adminAuctions, icon: 'gavel', label: 'Auctions' },
      { to: ROUTES.adminFlashDeals, icon: 'bolt', label: 'Flash deals' },
    ],
  },
  support: {
    label: 'Support desk',
    home: ROUTES.support,
    icon: 'support_agent',
    roles: [ROLES.STAFF],
    menu: [
      { to: ROUTES.supportOrders, icon: 'receipt_long', label: 'Orders' },
      { to: ROUTES.supportRefunds, icon: 'payments', label: 'Refunds' },
      { to: ROUTES.supportDisputes, icon: 'support_agent', label: 'Disputes' },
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
