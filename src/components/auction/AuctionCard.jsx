import { Link } from 'react-router'
import { ROUTES } from '@/constants/routes'
import { formatVND } from '@/utils/format'
import CountdownChip from './CountdownChip'
import './AuctionCard.css'

// Thẻ đấu giá, cùng kích thước với thẻ sản phẩm (design.md)
export default function AuctionCard({ auction, onPlaceBid }) {
  const href = ROUTES.auction(auction.id)
  const live = auction.status === 'LIVE'

  return (
    <article className="auction-card">
      <Link to={href} className="auction-card__media">
        <img src={auction.product.imageUrl} alt={auction.product.name} loading="lazy" width="300" height="300" />
        {live && (
          <span className="badge badge--live auction-card__live">
            <span className="auction-card__dot" />
            LIVE
          </span>
        )}
        <CountdownChip endTime={auction.endTime} short className="auction-card__timer" />
      </Link>

      <div className="auction-card__body">
        <Link to={href} className="auction-card__title">
          {auction.product.name}
        </Link>
        <p className="auction-card__start">Starting: {formatVND(auction.startPrice)}</p>
        <div className="auction-card__bid">
          <strong>{formatVND(auction.currentPrice)}</strong>
          <span>{auction.bidCount} bids</span>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm auction-card__cta"
          onClick={() => onPlaceBid?.(auction)}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            gavel
          </span>
          Place bid
        </button>
      </div>
    </article>
  )
}
