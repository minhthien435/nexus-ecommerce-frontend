import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { sellerShopApi } from '@/api'
import EmptyState from '@/components/common/EmptyState'
import { SectionError } from '@/components/common/Section'
import { Button } from '@/components/ui/button'
import {
  MIN_ORDER_NET_SUBTOTAL_FOR_REPUTATION,
  MIN_SELLER_REPUTATION,
  ORDER_COMPLETION_REWARD_POINTS,
  REPUTATION_BUYER_COOLDOWN_DAYS,
  SHOP_PROFILE_COMPLETION_REWARD_POINTS,
} from '@/constants/business'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import type { MyShop } from '@/types'
import { formatVND } from '@/utils/format'
import { getShopAuctionBlockReasonI18n } from '@/utils/sellerReputation'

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
  const { t } = useTranslation('seller')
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
        title={t('auctions.gate.noShopTitle')}
        description={t('auctions.gate.noShopDesc')}
        action={
          <Button asChild>
            <Link to={ROUTES.sellerRegister}>{t('auctions.gate.openShopBtn')}</Link>
          </Button>
        }
        className="rounded border border-line bg-surface p-8 text-center sm:p-12"
      />
    )
  }

  const blockReason = getShopAuctionBlockReasonI18n(shop)
  if (blockReason) {
    const orderRule = t('reputation.orderRewardRule', {
      points: ORDER_COMPLETION_REWARD_POINTS,
      minSubtotal: formatVND(MIN_ORDER_NET_SUBTOTAL_FOR_REPUTATION),
      days: REPUTATION_BUYER_COOLDOWN_DAYS,
    })
    return (
      <EmptyState
        icon="warning"
        title={shop.status !== 'ACTIVE' ? t('auctions.gate.inactiveTitle') : t('auctions.gate.lowRepTitle')}
        description={
          shop.status !== 'ACTIVE'
            ? t('auctions.gate.inactiveDesc', {
                name: shop.name,
                status: t(`shop.status.${shop.status}` as never),
                min: MIN_SELLER_REPUTATION,
              })
            : t('auctions.gate.lowRepDesc', {
                name: shop.name,
                score: shop.reputationScore,
                min: MIN_SELLER_REPUTATION,
                profilePoints: SHOP_PROFILE_COMPLETION_REWARD_POINTS,
                orderRule,
              })
        }
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link to={ROUTES.sellerShop}>{t('auctions.gate.goToShop')}</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link to={ROUTES.seller}>{t('auctions.gate.backToHub')}</Link>
            </Button>
          </div>
        }
        className="rounded border border-line bg-surface p-8 text-center sm:p-12"
      />
    )
  }

  return <>{children}</>
}
