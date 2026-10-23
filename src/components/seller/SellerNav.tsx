import { Link, useLocation } from 'react-router'
import Icon from '@/components/common/Icon'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/lib/utils'

// Menu khu Seller (Stitch: nexus_seller_center_*). Hiện chỉ có trang tạo phiên đấu giá (FE-307);
// các mục khác thuộc sprint sau, mở ra là Coming soon.
const MENU = [
  { path: ROUTES.seller, icon: 'storefront', label: 'Overview' },
  { path: ROUTES.sellerProducts, icon: 'inventory_2', label: 'Products' },
  { path: ROUTES.sellerAuctions, icon: 'gavel', label: 'Auctions' },
  { path: ROUTES.sellerOrders, icon: 'receipt_long', label: 'Orders' },
]

export default function SellerNav() {
  const { pathname } = useLocation()
  // Mục sáng khi đúng trang hoặc trang con (/seller/auctions/new thuộc "Auctions"); "Overview" chỉ sáng ở đúng /seller
  const isActive = (path: string) => pathname === path || (path !== ROUTES.seller && pathname.startsWith(`${path}/`))
  return (
    <nav aria-label="Seller center" className="overflow-hidden rounded border border-line bg-surface lg:sticky lg:top-24">
      <p className="m-0 border-b border-line px-4 py-3 text-xs font-semibold tracking-[0.08em] text-muted uppercase">Seller center</p>
      <ul className="m-0 list-none p-0">
        {MENU.map((item) => {
          const active = isActive(item.path)
          return (
            <li key={item.path} className="border-b border-line last:border-b-0">
              <Link
                to={item.path}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-canvas',
                  active && 'border-l-[3px] border-action bg-brand-tint pl-[13px] font-semibold text-action',
                )}
              >
                <Icon name={item.icon} className="text-[20px]" />
                {item.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
