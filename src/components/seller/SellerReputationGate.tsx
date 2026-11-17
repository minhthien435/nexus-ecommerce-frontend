import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { sellerShopApi } from '@/api'
import EmptyState from '@/components/common/EmptyState'
import { SectionError } from '@/components/common/Section'
import { Button } from '@/components/ui/button'
import {
  MIN_SELLER_REPUTATION,
  ORDER_COMPLETION_REWARD_POINTS,
  SHOP_PROFILE_COMPLETION_REWARD_POINTS,
} from '@/constants/business'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import type { MyShop } from '@/types'
import { getShopAuctionBlockReason } from '@/utils/sellerReputation'

export interface ShopGateState {
  data: MyShop | null | undefined
  loading: boolean
  error: unknown
  reload: () => void
}

interface SellerReputationGateProps {
  children: ReactNode
  /** Truyền sẵn kết quả getMyShop() nếu trang cha đã tải để tránh gọi API trùng */
  shopState?: ShopGateState
}

// Cổng kiểm tra uy tín thật của Shop (BE isSellerEligible: shop ACTIVE && reputationScore >= MIN_SELLER_REPUTATION)
export default function SellerReputationGate({ children, shopState }: SellerReputationGateProps) {
  const internal = useAsync(() => (shopState ? Promise.resolve(null) : sellerShopApi.getMyShop()), [Boolean(shopState)])
  const state = shopState ?? internal

  if (state.error) {
    return <SectionError error={state.error} onRetry={state.reload} />
  }

  if (state.loading && state.data === undefined) {
    return <div className="skeleton h-48 rounded" aria-hidden="true" />
  }

  const shop = state.data
  if (!shop) {
    return (
      <EmptyState
        icon="storefront"
        title="Open your shop first"
        description="You need an active shop before you can schedule new auctions."
        action={
          <Button asChild>
            <Link to={ROUTES.sellerRegister}>Open your shop</Link>
          </Button>
        }
        className="rounded border border-line bg-surface p-8 text-center sm:p-12"
      />
    )
  }

  const blockReason = getShopAuctionBlockReason(shop)
  if (blockReason) {
    return (
      <EmptyState
        icon="warning"
        title={shop.status !== 'ACTIVE' ? 'Your shop is not active' : 'Shop reputation is below the auction threshold'}
        description={
          shop.status !== 'ACTIVE'
            ? `Your shop "${shop.name}" currently has status ${shop.status}. Only active shops with at least ${MIN_SELLER_REPUTATION}/100 reputation can create auctions.`
            : `Your shop "${shop.name}" currently has ${shop.reputationScore}/100 reputation. You need at least ${MIN_SELLER_REPUTATION}/100 to create auctions. Complete your shop profile (+${SHOP_PROFILE_COMPLETION_REWARD_POINTS}) and complete orders without disputes (+${ORDER_COMPLETION_REWARD_POINTS} each, max 100) to raise your score.`
        }
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link to={ROUTES.sellerShop}>Go to shop profile</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link to={ROUTES.seller}>Back to Seller Hub</Link>
            </Button>
          </div>
        }
        className="rounded border border-line bg-surface p-8 text-center sm:p-12"
      />
    )
  }

  return <>{children}</>
}
