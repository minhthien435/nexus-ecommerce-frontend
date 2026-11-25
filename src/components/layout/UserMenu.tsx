import { Heart } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import Icon from '@/components/common/Icon'
import UserAvatar from '@/components/common/UserAvatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ROUTES } from '@/constants/routes'
import { canOpenShop, STAFF_AREAS, staffAreasOf } from '@/constants/staff'
import type { Role } from '@/types'

interface UserMenuProps {
  fullName: string
  email: string
  avatarUrl?: string | null
  roles: readonly Role[]
  onLogout: () => void
}

// Nút tài khoản trên Header: avatar + tên, bấm mới xổ danh sách (hồ sơ, đơn hàng, khu nhân viên theo role, đăng xuất).
// Gom các nút trước đây bày cả hàng (Seller Hub, Sell on Nexus, Hi …, Log out) cho header gọn.
export default function UserMenu({ fullName, email, avatarUrl, roles, onLogout }: UserMenuProps) {
  const { t } = useTranslation('layout')
  const areas = staffAreasOf(roles)
  const showSell = canOpenShop(roles)

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label={t('userMenu.accountMenu', { name: fullName })}
        className="group inline-flex max-w-56 cursor-pointer items-center gap-2 rounded border-0 bg-transparent px-1.5 py-1 font-medium text-ink outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-action/40 data-[state=open]:bg-canvas"
      >
        <UserAvatar fullName={fullName} avatarUrl={avatarUrl} size="sm" />
        <span className="truncate max-md:hidden">{fullName}</span>
        <Icon name="expand_more" className="text-[20px] text-muted transition-transform group-data-[state=open]:rotate-180 max-md:hidden" />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="flex items-center gap-2.5">
          <UserAvatar fullName={fullName} avatarUrl={avatarUrl} size="sm" />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-semibold">{fullName}</span>
            <span className="truncate text-xs font-normal text-muted">{email}</span>
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        <DropdownMenuItem asChild>
          <Link to={ROUTES.account.profile}>
            <Icon name="person" className="text-[20px] text-muted" />
            {t('userMenu.profile')}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to={ROUTES.account.orders}>
            <Icon name="receipt_long" className="text-[20px] text-muted" />
            {t('userMenu.orders')}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to={ROUTES.account.auctions}>
            <Icon name="gavel" className="text-[20px] text-muted" />
            {t('userMenu.auctions')}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to={ROUTES.wishlist}>
            <Heart className="size-5 shrink-0 text-muted" />
            {t('userMenu.wishlist')}
          </Link>
        </DropdownMenuItem>

        {/* Lối vào khu nhân viên (FE-301): Seller Hub cho SELLER, Support desk cho STAFF, ADMIN thấy cả 3.
            Người mua chưa bán hàng thì mời mở shop (tài khoản nhân viên không mở shop) */}
        {(areas.length > 0 || showSell) && <DropdownMenuSeparator />}
        {areas.map((area) => (
          <DropdownMenuItem key={area} asChild>
            <Link to={STAFF_AREAS[area].home}>
              <Icon name={STAFF_AREAS[area].icon} className="text-[20px] text-action" />
              {t(`staffAreas.${area}`)}
            </Link>
          </DropdownMenuItem>
        ))}
        {showSell && (
          <DropdownMenuItem asChild>
            <Link to={ROUTES.sellerRegister}>
              <Icon name="storefront" className="text-[20px] text-action" />
              {t('userMenu.sellOnNexus')}
            </Link>
          </DropdownMenuItem>
        )}

        <DropdownMenuSeparator />
        <DropdownMenuItem variant="danger" onSelect={onLogout}>
          <Icon name="logout" className="text-[20px]" />
          {t('userMenu.logOut')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
