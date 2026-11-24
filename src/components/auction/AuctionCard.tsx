import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import Badge from '@/components/common/Badge'
import Icon from '@/components/common/Icon'
import { ROUTES } from '@/constants/routes'
import { formatVND } from '@/utils/format'
import type { Auction } from '@/types'
import CountdownChip from './CountdownChip'
import { Button } from '@/components/ui/button'

interface AuctionCardProps {
  auction: Auction
  onPlaceBid?: (auction: Auction) => void
}

// Thẻ đấu giá, cùng kích thước với thẻ sản phẩm (design.md)
export default function AuctionCard({ auction, onPlaceBid }: AuctionCardProps) {
  const { t } = useTranslation('auction')
  const href = ROUTES.auction(auction.id)
  const live = auction.status === 'LIVE'

  return (
    <article className="flex h-full min-w-0 flex-col overflow-hidden rounded border border-line bg-surface transition-colors duration-200 hover:border-action">
      <Link to={href} className="relative block aspect-square bg-white">
        <img
          src={auction.product.imageUrl}
          alt={auction.product.name}
          loading="lazy"
          width="300"
          height="300"
          className="size-full object-cover"
        />
        {live && (
          <Badge variant="live" className="absolute top-2 left-2">
            <span className="size-1.5 animate-live-pulse rounded-full bg-white" />
            {t('card.liveBadge')}
          </Badge>
        )}
        <CountdownChip endTime={auction.endTime} short size="sm" className="absolute top-2 right-2" />
      </Link>

      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <Link to={href} className="line-clamp-2 min-h-[2.8em] text-[13px] leading-[1.4] hover:text-action">
          {auction.product.name}
        </Link>
        <p className="m-0 text-xs text-muted">{t('card.startingPrice', { price: formatVND(auction.startPrice) })}</p>
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <strong className="text-base font-bold text-price tabular-nums">{formatVND(auction.currentPrice)}</strong>
          <span className="text-xs text-muted">{t('card.bids', { count: auction.bidCount })}</span>
        </div>
        <Button asChild size="sm" className="mt-auto w-full">
          <Link
            to={href}
            onClick={
              onPlaceBid
                ? (e) => {
                    e.preventDefault()
                    onPlaceBid(auction)
                  }
                : undefined
            }
          >
            <Icon name="gavel" className="text-[18px]" />
            {t('card.placeBid')}
          </Link>
        </Button>
      </div>
    </article>
  )
}
