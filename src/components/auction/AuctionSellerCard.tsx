import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { shopsApi } from '@/api'
import type { SellerSummary } from '@/types'
import { ROUTES } from '@/constants/routes'
import Badge from '@/components/common/Badge'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { useAsync } from '@/hooks/useAsync'
import { useChat } from '@/hooks/useChat'

interface AuctionSellerCardProps {
  seller: SellerSummary
  shopSlug?: string | null
  productSlug?: string
  isOwnAuction?: boolean
}

export default function AuctionSellerCard({ seller, shopSlug, productSlug, isOwnAuction }: AuctionSellerCardProps) {
  const { t } = useTranslation('auction')
  const { openShopChat, widgetEnabled } = useChat()
  const isVip = seller.trustLevel === 'VIP'
  const isTrusted = seller.trustLevel === 'TRUSTED'
  const slug = shopSlug ?? seller.shopSlug
  const shop = useAsync(() => (slug ? shopsApi.getShop(slug) : Promise.resolve(null)), [slug])

  const handleChatWithSeller = () => {
    if (shop.data?.id) {
      void openShopChat({ shopId: shop.data.id, productSlug })
    }
  }

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase()
  }

  return (
    <div className="rounded border border-line bg-surface p-4">
      <div className="flex items-center gap-3">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-canvas text-base font-bold text-foreground border border-line">
          {getInitials(seller.shopName)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h4 className="m-0 truncate text-sm font-semibold text-foreground">
              {seller.shopName}
            </h4>
            {isVip && (
              <Badge variant="soft" className="text-[10px] px-1.5 py-0 bg-amber-100 text-amber-800">
                {t('sellerCard.vipBadge')}
              </Badge>
            )}
            {isTrusted && !isVip && (
              <Badge variant="new" className="text-[10px] px-1.5 py-0">
                {t('sellerCard.trustedBadge')}
              </Badge>
            )}
          </div>
          <p className="m-0 mt-0.5 text-xs text-muted flex items-center gap-1.5">
            <Icon name="verified" className="text-sm text-action" />
            <span>{t('sellerCard.reputationScore')}</span>
            <strong className="text-foreground font-semibold">{t('sellerCard.scoreValue', { score: seller.reputationScore })}</strong>
          </p>
        </div>
      </div>

      <div className="mt-4 flex gap-2">
        {slug && (
          <Button variant="secondary" size="sm" asChild className="flex-1 text-xs">
            <Link to={ROUTES.shop(slug)}>
              <Icon name="storefront" className="text-sm" />
              {t('sellerCard.viewStore')}
            </Link>
          </Button>
        )}
        {widgetEnabled && !isOwnAuction && shop.data?.id && (
          <Button
            variant="secondary"
            size="sm"
            className="border-action text-action text-xs gap-1.5"
            type="button"
            onClick={handleChatWithSeller}
          >
            <Icon name="chat" className="text-sm" />
            {t('sellerCard.chatWithSeller')}
          </Button>
        )}
      </div>
    </div>
  )
}
