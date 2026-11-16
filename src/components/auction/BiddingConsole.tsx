import { useState, useMemo, useEffect } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { formatVND, formatCountdown, formatDateTime, formatMoney } from '@/utils/format'
import type { Auction } from '@/types'
import type { AuctionRoomState } from '@/hooks/useAuctionRoom'
import { ROUTES } from '@/constants/routes'
import Badge from '@/components/common/Badge'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import AuctionWinnerModal from './AuctionWinnerModal'
import { auctionApi, type BuyerParticipationItem } from '@/api'

interface BiddingConsoleProps {
  auction: Auction
  roomState: AuctionRoomState
}

export default function BiddingConsole({ auction, roomState }: BiddingConsoleProps) {
  const { user } = useAuth()
  const { showToast } = useToast()
  const location = useLocation()

  const {
    currentPrice,
    phase,
    startsInSeconds,
    remainingSeconds,
    winner,
    isSniped,
    snipedInfo,
    userBidStatus,
    highestBidderId,
    isSubmitting,
    placeBid,
  } = roomState

  const bidStep = auction.bidStep || 50_000
  const minNextBid = currentPrice + bidStep

  const [enteredAmount, setEnteredAmount] = useState<number | null>(null)
  const [inputError, setInputError] = useState<string | null>(null)
  const [wonParticipation, setWonParticipation] = useState<BuyerParticipationItem | null>(null)
  const [wonLoading, setWonLoading] = useState(false)

  // Bid amount to display: if user entered amount >= minNextBid use it, otherwise default to minNextBid
  const activeBidAmount = enteredAmount != null && enteredAmount >= minNextBid ? enteredAmount : minNextBid

  const isSeller = Boolean(user && (user.id === auction.seller?.id || (auction as unknown as { sellerId?: string }).sellerId === user.id))
  const isClosedStatus = ['ENDED', 'SETTLED', 'FAILED', 'CANCELLED'].includes(auction.status)
  const isEnded = phase === 'ENDED' || isClosedStatus || Boolean(winner)
  // Chưa mở / đang diễn ra tính theo GIỜ THẬT (startTime, endTime), không theo status: BE có thể vẫn trả SCHEDULED
  // sau giờ mở phiên (chưa có job kích hoạt) nhưng vẫn nhận lượt đặt giá đầu tiên và tự kích hoạt phiên
  const isUpcoming = !isEnded && phase === 'UPCOMING'

  // Final settlement status: check winner socket payload first, fallback to auction.status
  const finalStatus = winner?.status ?? auction.status

  // Effective winnerId & finalPrice:
  // ONLY recognize winner when auction is SETTLED.
  // FAILED or CANCELLED auctions have no winner (BE sends winnerId: null).
  const effectiveWinnerId =
    finalStatus === 'SETTLED' ? (winner?.winnerId ?? auction.highestBidderId ?? null) : null
  const effectiveFinalPrice = winner?.finalPrice ?? currentPrice

  // Determine if current user is the winner
  const isCurrentUserWinner = Boolean(
    user && effectiveWinnerId && (user.id === effectiveWinnerId || (winner?.winnerId === user.id))
  )

  // Auto-open Winner Modal state: dismissible by user
  const [isDismissed, setIsDismissed] = useState(false)
  const showWinnerModal = isEnded && isCurrentUserWinner && !isDismissed

  // Fetch participation details (A4/A6) when user won the auction
  useEffect(() => {
    if (!isEnded || !isCurrentUserWinner) {
      return
    }

    let mounted = true
    const canonicalId = auction.auctionId || auction.id

    const timer = setTimeout(() => {
      if (!mounted) return
      setWonLoading(true)
      auctionApi
        .getMyParticipations({ tab: 'WON', page: 1, limit: 20 })
        .then((res) => {
          if (!mounted) return
          const match = res.items.find(
            (item) =>
              item.auction.id === canonicalId ||
              item.auction.auctionId === canonicalId ||
              (auction.code && item.auction.code === auction.code)
          )
          if (match) {
            setWonParticipation(match)
          }
        })
        .catch(() => {
          // Ignore error
        })
        .finally(() => {
          if (mounted) {
            setWonLoading(false)
          }
        })
    }, 0)

    return () => {
      mounted = false
      clearTimeout(timer)
    }
  }, [isEnded, isCurrentUserWinner, auction.auctionId, auction.id, auction.code])

  // 1. BR-5.2.2: Self-Outbid Prohibition
  const isLeading = Boolean(
    user && (
      (highestBidderId && highestBidderId === user.id) ||
      (auction.highestBidderId && auction.highestBidderId === user.id) ||
      userBidStatus === 'highest'
    )
  )

  // 2. Minimum reputation check (requires >= 50 score)
  const userRep = typeof user?.reputationScore === 'number' ? user.reputationScore : 100
  const isLowRep = Boolean(user && userRep < 50)

  // 3. Minimum bid validation (>= minNextBid)
  const isInvalidAmount = activeBidAmount < minNextBid

  // Combined disable condition
  const isBidDisabled = isSeller || isLeading || isEnded || isLowRep || isInvalidAmount || isSubmitting

  // Quick increment
  const handleQuickAdd = (addAmount: number) => {
    if (isSeller || isLeading || isEnded || isLowRep) return
    const base = activeBidAmount >= minNextBid ? activeBidAmount : minNextBid
    const nextAmount = base + addAmount
    setEnteredAmount(nextAmount)
    setInputError(null)
  }

  // Reset to minimum
  const handleSetMinBid = () => {
    if (isSeller || isLeading || isEnded || isLowRep) return
    setEnteredAmount(minNextBid)
    setInputError(null)
  }

  // Step change (+/- 1 step)
  const handleStepChange = (direction: 1 | -1) => {
    if (isSeller || isLeading || isEnded || isLowRep) return
    const base = activeBidAmount >= minNextBid ? activeBidAmount : minNextBid
    const nextAmount = Math.max(minNextBid, base + direction * bidStep)
    setEnteredAmount(nextAmount)
    setInputError(null)
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = Number(e.target.value.replace(/\D/g, ''))
    setEnteredAmount(value)
    if (value < minNextBid) {
      setInputError(`Your bid must be at least ${formatVND(minNextBid)}.`)
    } else {
      setInputError(null)
    }
  }

  const handleSubmitBid = async (e: React.FormEvent) => {
    e.preventDefault()

    if (isSeller) {
      showToast({
        title: 'Cannot place bid',
        message: 'You cannot bid on your own auction.',
        type: 'error',
      })
      setInputError('You cannot bid on your own auction.')
      return
    }

    if (isLeading) {
      showToast({
        title: 'Cannot place bid',
        message: 'You are currently the highest bidder. Please wait for counter-bids before bidding again.',
        type: 'error',
      })
      return
    }

    if (isLowRep) {
      showToast({
        title: 'Insufficient reputation score',
        message: 'A minimum reputation score of 50 is required to participate in bidding.',
        type: 'error',
      })
      return
    }

    if (activeBidAmount < minNextBid) {
      setInputError(`Your bid must be at least ${formatVND(minNextBid)}.`)
      return
    }

    const res = await placeBid(activeBidAmount, user?.id)
    if (res.success) {
      showToast({
        title: 'Bid placed successfully!',
        message: `You placed a leading bid of ${formatVND(activeBidAmount)}.`,
        type: 'success',
      })
      setInputError(null)
      setEnteredAmount(null) // Reset to new minNextBid
    } else {
      showToast({
        title: 'Bid submission failed',
        message: res.message || 'Please verify the bid amount and try again.',
        type: 'error',
      })
      if (res.message) {
        setInputError(res.message)
      }
    }
  }

  // Button text
  const getButtonText = () => {
    if (isSubmitting) return 'Submitting bid...'
    if (isSeller) return 'You cannot bid on your own auction'
    if (isLeading) return 'You are leading - Waiting for others'
    if (isEnded) return 'Auction ended'
    if (isLowRep) return 'Insufficient reputation score'
    if (isInvalidAmount) return `Minimum bid ${formatVND(minNextBid)}`
    return `Place bid ${formatVND(activeBidAmount)}`
  }

  // Helper text when disabled
  const helperInfo = useMemo(() => {
    if (isSeller) {
      return {
        color: 'text-amber-on-white',
        icon: 'info',
        text: 'You cannot bid on your own auction.',
      }
    }
    if (isLeading) {
      return {
        color: 'text-amber-on-white',
        icon: 'info',
        text: 'You are currently the highest bidder. Please wait for counter-bids before bidding again.',
      }
    }
    if (isLowRep) {
      return {
        color: 'text-danger',
        icon: 'error',
        text: `Your reputation score is ${userRep}/100. A minimum of 50 is required to participate in bidding.`,
      }
    }
    if (isEnded) {
      return {
        color: 'text-muted',
        icon: 'lock',
        text: 'The auction has concluded. No further bids can be accepted.',
      }
    }
    return null
  }, [isSeller, isLeading, isLowRep, isEnded, userRep])

  const statusLabel = useMemo(() => {
    if (isEnded) return { text: 'ENDED', variant: 'soft' as const, className: 'bg-line text-muted' }
    if (isUpcoming) return { text: 'UPCOMING', variant: 'soft' as const, className: 'bg-amber-100 text-amber-800' }
    return { text: 'LIVE AUCTION', variant: 'live' as const, className: '' }
  }, [isEnded, isUpcoming])

  return (
    <div className="rounded-lg border border-line bg-surface p-5 shadow-sm space-y-4">
      {/* Status Header & Countdown Timer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-2">
          <Badge variant={statusLabel.variant} className={`px-2.5 py-1 text-xs uppercase tracking-wide ${statusLabel.className}`}>
            {!isEnded && !isUpcoming && <span className="size-2 animate-live-pulse rounded-full bg-white mr-1.5 inline-block" />}
            {statusLabel.text}
          </Badge>
        </div>

        <div className="flex items-center gap-2 text-right">
          <Icon name="timer" className="text-xl text-amber-500 animate-pulse" />
          <div>
            <div className="text-[11px] uppercase tracking-wider text-muted font-medium">
              {isUpcoming ? 'Starts in' : 'Time remaining'}
            </div>
            <div className="text-2xl font-black text-amber-on-white font-mono tabular-nums leading-none">
              {isEnded ? '00:00:00' : formatCountdown(isUpcoming ? startsInSeconds : remainingSeconds)}
            </div>
          </div>
        </div>
      </div>

      {/* Anti-sniping notification banner */}
      {isSniped && (
        <div className="rounded border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800 flex items-start gap-2.5 animate-fadeIn">
          <Icon name="alarm" className="text-base text-amber-600 mt-0.5 shrink-0" />
          <div>
            <strong className="font-semibold block">⏱️ Anti-sniping protection activated!</strong>
            {snipedInfo?.message || 'Auction automatically extended by 60 seconds due to a last-minute bid.'}
          </div>
        </div>
      )}

      {/* State Banner: Leading / Outbid / Ended */}
      {isLeading && !isEnded && (
        <div className="rounded border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-800 flex items-center gap-2 animate-fadeIn">
          <Icon name="check_circle" className="text-base text-emerald-600 shrink-0" />
          <span>
            <strong>Great!</strong> You are currently the highest bidder for this item.
          </span>
        </div>
      )}

      {!isLeading && userBidStatus === 'outbid' && !isEnded && (
        <div className="rounded border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800 flex items-center justify-between gap-2 animate-fadeIn">
          <div className="flex items-center gap-2">
            <Icon name="warning" className="text-base text-rose-600 shrink-0" />
            <span>
              <strong>You have been outbid!</strong> Place a higher bid to regain the lead.
            </span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            className="h-7 text-xs border-rose-300 text-rose-700 hover:bg-rose-100"
            onClick={() => handleQuickAdd(bidStep)}
          >
            Bid now
          </Button>
        </div>
      )}

      {isEnded && (
        <div className="rounded border border-line bg-canvas p-4 text-center space-y-3">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-500">
            <Icon name={finalStatus === 'CANCELLED' || finalStatus === 'FAILED' ? 'event_busy' : 'emoji_events'} className="text-3xl text-amber-500" />
          </div>
          <div>
            <h4 className="text-base font-bold text-foreground m-0">
              {finalStatus === 'SETTLED'
                ? isCurrentUserWinner
                  ? '🎉 Congratulations! You won this auction!'
                  : 'Auction has ended'
                : finalStatus === 'FAILED'
                  ? 'Auction ended without a winner (reserve not met)'
                  : finalStatus === 'CANCELLED'
                    ? 'Auction was cancelled'
                    : 'Finalising the result...'}
            </h4>
            <p className="text-sm text-muted mt-1 m-0">
              {finalStatus === 'SETTLED' ? (
                isCurrentUserWinner ? (
                  <>
                    Your winning bid was <strong className="text-price font-bold">{formatMoney(effectiveFinalPrice)}</strong>.
                  </>
                ) : effectiveWinnerId ? (
                  <>
                    Winner: <strong className="text-foreground">{auction.highestBidderMasked || 'Winning bidder'}</strong> with winning bid of{' '}
                    <strong className="text-price font-bold">{formatMoney(effectiveFinalPrice)}</strong>
                  </>
                ) : (
                  <>
                    Final price: <strong className="text-price font-bold">{formatMoney(currentPrice)}</strong>
                  </>
                )
              ) : finalStatus === 'FAILED' ? (
                <>
                  No bids reached the reserve price. Final bid was <strong className="text-foreground font-semibold">{formatMoney(currentPrice)}</strong>.
                </>
              ) : finalStatus === 'CANCELLED' ? (
                <>This auction was cancelled by the administrator or seller.</>
              ) : (
                <>The bidding window has ended. The final settlement is being processed.</>
              )}
            </p>
          </div>

          {/* Action buttons for winner or participant */}
          {finalStatus === 'SETTLED' && isCurrentUserWinner ? (
            <div className="pt-2 flex flex-col gap-2">
              {wonParticipation?.orderId ? (
                wonParticipation.settlementStatus === 'PAID' || wonParticipation.settlementStatus === 'COMPLETED' ? (
                  <Button asChild size="sm" variant="secondary" className="w-full">
                    <Link to={ROUTES.account.order(wonParticipation.orderId)}>
                      <Icon name="receipt_long" className="text-base mr-1.5" />
                      View order details
                    </Link>
                  </Button>
                ) : (
                  <Button asChild size="sm" className="w-full bg-orange-600 hover:bg-orange-700">
                    <Link to={ROUTES.account.order(wonParticipation.orderId)}>
                      <Icon name="payments" className="text-base mr-1.5" />
                      Pay now ({formatMoney(effectiveFinalPrice)})
                    </Link>
                  </Button>
                )
              ) : (
                <Button asChild size="sm" className="w-full bg-orange-600 hover:bg-orange-700" disabled={wonLoading}>
                  <Link to={`${ROUTES.account.auctions}?tab=WON`}>
                    <Icon name={wonLoading ? 'sync' : 'payments'} className={`text-base mr-1.5 ${wonLoading ? 'animate-spin' : ''}`} />
                    {wonLoading ? 'Preparing your order…' : 'Complete payment in My Auctions'}
                  </Link>
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setIsDismissed(false)}
                className="w-full text-xs"
              >
                View winning details
              </Button>
            </div>
          ) : (
            <div className="pt-1">
              <Button asChild variant="secondary" size="sm" className="w-full">
                <Link to={ROUTES.auctions}>Browse other live auctions</Link>
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Current Price Block & Bid Increments */}
      <div className="rounded-lg bg-canvas/70 p-4 border border-line/80 space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="text-xs uppercase font-medium text-muted">Current price</span>
          <span className="text-xs text-muted">
            {auction.bidCount} bids ({auction.bidderCount} participants)
          </span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="text-3xl sm:text-4xl font-extrabold text-price tabular-nums tracking-tight">
            {formatVND(currentPrice)}
          </span>
          {auction.highestBidderMasked && (
            <span className="text-xs text-muted">
              by <span className="font-mono font-medium text-foreground">{auction.highestBidderMasked}</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-y-1 text-xs text-muted border-t border-line/60 pt-2">
          <span>
            Bid increment: <strong className="text-foreground">+{formatVND(bidStep)}</strong>
          </span>
          <span>
            Next minimum bid: <strong className="text-action font-semibold">{formatVND(minNextBid)}</strong>
          </span>
        </div>
      </div>

      {/* Phiên chưa mở: báo giờ mở, chưa cho đặt giá */}
      {isUpcoming && auction.startTime && (
        <div className="rounded border border-line bg-canvas p-4 text-xs text-muted flex items-start gap-2.5">
          <Icon name="schedule" className="text-base text-amber-on-white shrink-0 mt-0.5" />
          <div>
            <strong className="font-semibold block mb-0.5 text-foreground">Bidding has not started yet</strong>
            Bidding opens on {formatDateTime(auction.startTime)} and closes on {formatDateTime(auction.endTime)}.
          </div>
        </div>
      )}

      {/* Bidding Form or Restriction Notice / Login Prompt */}
      {!isEnded && !isUpcoming && (
        <div className="space-y-3 pt-1">
          {/* Seller restriction notice */}
          {isSeller ? (
            <div className="rounded border border-amber-200 bg-amber-50/60 p-4 text-xs text-amber-800 flex items-start gap-2.5">
              <Icon name="info" className="text-base text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong className="font-semibold block mb-0.5">Notice for Sellers</strong>
                You own this auction listing. To ensure market integrity, sellers cannot bid on their own products.
              </div>
            </div>
          ) : !user ? (
            /* Unauthenticated guest prompt */
            <div className="rounded border border-line bg-canvas p-4 text-center space-y-2">
              <p className="text-xs text-muted m-0">Please sign in to place bids in this auction.</p>
              <Button asChild className="w-full">
                <Link to={`${ROUTES.login}?redirect=${encodeURIComponent(location.pathname)}`}>
                  <Icon name="login" className="text-base mr-1.5" />
                  Sign in to bid
                </Link>
              </Button>
            </div>
          ) : (
            /* Realtime Bid Form */
            <form onSubmit={handleSubmitBid} className="space-y-3">
              {/* Quick Increment Buttons */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-muted block">
                    Quick increments:
                  </label>
                  {activeBidAmount > minNextBid && (
                    <button
                      type="button"
                      disabled={isLeading || isEnded || isLowRep}
                      onClick={handleSetMinBid}
                      className="text-[11px] text-action hover:underline font-medium cursor-pointer disabled:opacity-40"
                    >
                      Reset to minimum ({formatVND(minNextBid)})
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isLeading || isEnded || isLowRep || activeBidAmount === minNextBid}
                    className="text-xs py-1.5 font-medium disabled:opacity-40 disabled:cursor-not-allowed"
                    onClick={handleSetMinBid}
                    title="Set to minimum valid bid"
                  >
                    Minimum
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isLeading || isEnded || isLowRep}
                    className="text-xs py-1.5 font-medium disabled:opacity-40 disabled:cursor-not-allowed"
                    onClick={() => handleQuickAdd(bidStep)}
                    title={`Add ${formatVND(bidStep)}`}
                  >
                    +{formatVND(bidStep)}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isLeading || isEnded || isLowRep}
                    className="text-xs py-1.5 font-medium disabled:opacity-40 disabled:cursor-not-allowed"
                    onClick={() => handleQuickAdd(bidStep * 2)}
                    title={`Add ${formatVND(bidStep * 2)}`}
                  >
                    +{formatVND(bidStep * 2)}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isLeading || isEnded || isLowRep}
                    className="text-xs py-1.5 font-medium disabled:opacity-40 disabled:cursor-not-allowed"
                    onClick={() => handleQuickAdd(bidStep * 5)}
                    title={`Add ${formatVND(bidStep * 5)}`}
                  >
                    +{formatVND(bidStep * 5)}
                  </Button>
                </div>
              </div>

              {/* Number Input with - and + buttons */}
              <div className="space-y-1">
                <label htmlFor="customBidInput" className="text-xs font-medium text-muted block">
                  Your bid amount (VND):
                </label>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={isLeading || isEnded || isLowRep || activeBidAmount <= minNextBid}
                    onClick={() => handleStepChange(-1)}
                    className="size-10 shrink-0 text-lg font-bold disabled:opacity-30 disabled:cursor-not-allowed"
                    title="Decrease 1 increment"
                  >
                    -
                  </Button>
                  <div className="relative flex-1">
                    <input
                      id="customBidInput"
                      type="text"
                      inputMode="numeric"
                      disabled={isLeading || isEnded || isLowRep}
                      value={activeBidAmount ? activeBidAmount.toLocaleString('vi-VN') : ''}
                      onChange={handleInputChange}
                      placeholder={minNextBid.toLocaleString('vi-VN')}
                      className="w-full rounded border border-line bg-surface px-3 py-2 text-base font-bold text-foreground tabular-nums text-center focus:border-action focus:outline-none focus:ring-1 focus:ring-action disabled:bg-canvas disabled:text-muted disabled:cursor-not-allowed"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted">
                      VND
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={isLeading || isEnded || isLowRep}
                    onClick={() => handleStepChange(1)}
                    className="size-10 shrink-0 text-lg font-bold disabled:opacity-30 disabled:cursor-not-allowed"
                    title="Increase 1 increment"
                  >
                    +
                  </Button>
                </div>
                {inputError && !isLeading && (
                  <p className="text-xs text-danger font-medium m-0 flex items-center gap-1 mt-1">
                    <Icon name="error" className="text-sm" />
                    {inputError}
                  </p>
                )}
              </div>

              {/* Submit Bid Button */}
              <div>
                <Button
                  type="submit"
                  size="lg"
                  disabled={isBidDisabled}
                  className={cn(
                    'w-full text-base font-bold py-3 transition-colors duration-200 select-none',
                    // Khoá thì bỏ độ mờ mặc định của Button (opacity-40) để chữ vẫn đọc rõ trên nền trắng
                    isBidDisabled
                      ? isLeading && !isSubmitting
                        ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 cursor-not-allowed hover:bg-emerald-50 disabled:opacity-100'
                        : 'border border-line bg-canvas text-ink/70 cursor-not-allowed hover:bg-canvas disabled:opacity-100'
                      : 'bg-action hover:bg-action-hover text-white shadow-md cursor-pointer'
                  )}
                >
                  {isSubmitting ? (
                    <span className="flex items-center gap-2">
                      <Icon name="sync" className="animate-spin text-lg" />
                      {getButtonText()}
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <Icon name={isLeading ? 'check_circle' : 'gavel'} className="text-lg" />
                      {getButtonText()}
                    </span>
                  )}
                </Button>

                {/* Helper text when disabled */}
                {helperInfo && (
                  <p className={cn('text-xs font-medium text-center m-0 flex items-center justify-center gap-1.5 mt-2.5', helperInfo.color)}>
                    <Icon name={helperInfo.icon} className="text-sm shrink-0" />
                    <span>{helperInfo.text}</span>
                  </p>
                )}
              </div>
            </form>
          )}
        </div>
      )}

      {/* Anti-sniping Protection Rule */}
      <div className="border-t border-line/60 pt-3 text-[11px] text-muted flex items-start gap-1.5">
        <Icon name="shield" className="text-sm text-action mt-0.5 shrink-0" />
        <span>
          <strong>Protection rule:</strong> Bids placed in the final 60 seconds automatically extend the auction by 60 seconds to ensure fair bidding (up to 10 extensions).
        </span>
      </div>
      {/* Winner Modal */}
      {showWinnerModal && (
        <AuctionWinnerModal
          open={showWinnerModal}
          onOpenChange={(open) => setIsDismissed(!open)}
          auction={auction}
          finalPrice={effectiveFinalPrice}
          winnerId={auction.highestBidderMasked || effectiveWinnerId || ''}
          isCurrentUserWinner={isCurrentUserWinner}
          participation={wonParticipation}
          loading={wonLoading}
        />
      )}
    </div>
  )
}
