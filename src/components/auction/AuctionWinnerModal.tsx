import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { auctionApi, type BuyerParticipationItem } from '@/api'
import CountdownChip from '@/components/auction/CountdownChip'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ROUTES } from '@/constants/routes'
import { formatMoney } from '@/utils/format'
import type { Auction } from '@/types'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'

interface AuctionWinnerModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  auction: Auction
  finalPrice: number
  winnerId: string
  isCurrentUserWinner: boolean
}

export default function AuctionWinnerModal({
  open,
  onOpenChange,
  auction,
  finalPrice,
  winnerId,
  isCurrentUserWinner,
}: AuctionWinnerModalProps) {
  const [participation, setParticipation] = useState<BuyerParticipationItem | null>(null)
  const [loading, setLoading] = useState(false)

  const auctionCanonicalId = auction.auctionId || auction.id
  const auctionDisplayCode = auction.code ? `#${auction.code}` : ''

  useEffect(() => {
    if (!open || !isCurrentUserWinner) {
      return
    }

    let isMounted = true

    // Call getMyParticipations (A4) to fetch orderId & paymentDeadlineAt for the won auction
    auctionApi
      .getMyParticipations({ tab: 'WON', page: 1, limit: 20 })
      .then((res) => {
        if (!isMounted) return
        const match = res.items.find(
          (item) =>
            item.auction.id === auctionCanonicalId ||
            item.auction.auctionId === auctionCanonicalId ||
            (auction.code && item.auction.code === auction.code)
        )
        if (match) {
          setParticipation(match)
        }
      })
      .catch(() => {
        // Fallback: silence error, user can still navigate to my auctions or order page
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [open, isCurrentUserWinner, auctionCanonicalId, auction.code])

  const orderId = participation?.orderId ?? null
  const paymentDeadlineAt = participation?.paymentDeadlineAt ?? null
  const isPaid = participation?.settlementStatus === 'PAID' || participation?.settlementStatus === 'COMPLETED'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="text-center sm:text-center items-center pr-0">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-amber-500/10 text-amber-500 mb-2">
            <Icon name="emoji_events" className="text-3xl text-amber-500" />
          </div>
          <DialogTitle className="text-xl font-bold text-foreground">
            {isCurrentUserWinner ? 'Congratulations! You won the auction!' : 'Auction has concluded'}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted">
            {isCurrentUserWinner
              ? `You had the winning bid for auction ${auctionDisplayCode}. Please complete payment to confirm your order.`
              : `Auction ${auctionDisplayCode} ended with a final winning price of ${formatMoney(finalPrice)}.`}
          </DialogDescription>
        </DialogHeader>

        {/* Product summary card */}
        <div className="flex items-center gap-3 rounded border border-line bg-canvas/60 p-3.5">
          <img
            src={auction.product.imageUrl || FALLBACK_PRODUCT_IMAGE}
            alt={auction.product.name}
            className="size-16 rounded border border-line bg-white object-cover shrink-0"
            onError={(e) => {
              if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
            }}
          />
          <div className="min-w-0 flex-1">
            <p className="line-clamp-1 text-sm font-semibold text-foreground m-0">{auction.product.name}</p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xs text-muted">Final winning bid:</span>
              <strong className="text-base font-bold text-price tabular-nums">{formatMoney(finalPrice)}</strong>
            </div>
            {!isCurrentUserWinner && winnerId && (
              <p className="text-xs text-muted m-0 mt-0.5">
                Winner: <span className="font-mono text-foreground font-medium">{winnerId}</span>
              </p>
            )}
          </div>
        </div>

        {/* Winner payment info */}
        {isCurrentUserWinner && (
          <div className="rounded border border-amber-200 bg-amber-50/60 p-3.5 text-xs text-amber-900 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium flex items-center gap-1.5">
                <Icon name="schedule" className="text-base text-amber-600" />
                Payment window:
              </span>
              {isPaid ? (
                <span className="font-semibold text-success">Paid</span>
              ) : paymentDeadlineAt ? (
                <div className="flex items-center gap-1">
                  <CountdownChip endTime={paymentDeadlineAt} size="sm" />
                </div>
              ) : (
                <span className="text-muted font-medium">24 hours from settlement</span>
              )}
            </div>
            <p className="m-0 text-muted leading-relaxed">
              Winning bids are held securely by Nexus Escrow. Unpaid items after 24 hours will be released and may affect your buyer reputation score.
            </p>
          </div>
        )}

        <DialogFooter className="flex-col sm:flex-row gap-2 pt-2">
          {isCurrentUserWinner ? (
            <>
              <Button variant="secondary" size="sm" asChild className="w-full sm:w-auto">
                <Link to={ROUTES.account.auctions}>View my auctions</Link>
              </Button>
              {orderId ? (
                isPaid ? (
                  <Button size="sm" asChild className="w-full sm:w-auto">
                    <Link to={ROUTES.account.order(orderId)}>View order</Link>
                  </Button>
                ) : (
                  <Button size="sm" asChild className="w-full sm:w-auto bg-orange-600 hover:bg-orange-700">
                    <Link to={ROUTES.account.order(orderId)}>
                      <Icon name="payments" className="text-base mr-1" />
                      Pay now ({formatMoney(finalPrice)})
                    </Link>
                  </Button>
                )
              ) : (
                <Button
                  size="sm"
                  asChild
                  className="w-full sm:w-auto bg-orange-600 hover:bg-orange-700"
                  disabled={loading}
                >
                  <Link to={`${ROUTES.account.auctions}?tab=WON`}>
                    <Icon name={loading ? 'sync' : 'payments'} className={`text-base mr-1 ${loading ? 'animate-spin' : ''}`} />
                    {loading ? 'Preparing order…' : 'Proceed to payment'}
                  </Link>
                </Button>
              )}
            </>
          ) : (
            <>
              <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
                Close
              </Button>
              <Button size="sm" asChild className="w-full sm:w-auto">
                <Link to={ROUTES.auctions}>Browse other auctions</Link>
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
