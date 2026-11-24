import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { coinApi, type BuyerParticipationItem } from '@/api'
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
import { useAsync } from '@/hooks/useAsync'
import { applyCoinDiscount, formatCoins, lockedCoins, maxRedeemableCoins } from '@/utils/coin'
import { formatMoney } from '@/utils/format'
import { hasPayosOrderLink } from '@/utils/payosReturn'
import type { Auction, CoinWallet } from '@/types'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'

interface AuctionWinnerModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  auction: Auction
  finalPrice: number
  winnerId: string
  isCurrentUserWinner: boolean
  participation: BuyerParticipationItem | null
  loading: boolean
}

export default function AuctionWinnerModal({
  open,
  onOpenChange,
  auction,
  finalPrice,
  winnerId,
  isCurrentUserWinner,
  participation,
  loading,
}: AuctionWinnerModalProps) {
  const { t } = useTranslation('auction')
  const auctionDisplayCode = auction.code ? `#${auction.code}` : ''

  const orderId = participation?.orderId ?? null
  const paymentDeadlineAt = participation?.paymentDeadlineAt ?? null
  const isPaid = participation?.settlementStatus === 'PAID' || participation?.settlementStatus === 'COMPLETED'
  const shouldLoadWallet = open && isCurrentUserWinner && !isPaid && Boolean(orderId)
  const isCoinLocked = Boolean(orderId && hasPayosOrderLink(orderId))

  const walletQuery = useAsync<CoinWallet | null>(
    () => (shouldLoadWallet && !isCoinLocked ? coinApi.getWallet() : Promise.resolve(null)),
    [shouldLoadWallet, isCoinLocked],
  )
  const wallet = walletQuery.data ?? null
  const availableBalance = wallet?.availableBalance ?? 0

  const [useCoinsEnabled, setUseCoinsEnabled] = useState(false)
  const [requestedCoins, setRequestedCoins] = useState<number | null>(null)

  const maxCoins = useMemo(
    () =>
      isCoinLocked
        ? 0
        : maxRedeemableCoins({
            subtotal: finalPrice,
            total: finalPrice,
            availableBalance,
            policy: wallet ?? undefined,
          }),
    [isCoinLocked, finalPrice, availableBalance, wallet],
  )

  const coinSummary = useMemo(
    () =>
      isCoinLocked
        ? { maxCoins: 0, useCoins: 0, coinDiscountAmount: 0, payableAmount: finalPrice }
        : applyCoinDiscount({
            subtotal: finalPrice,
            total: finalPrice,
            requestedCoins: useCoinsEnabled ? (requestedCoins ?? maxCoins) : 0,
            availableBalance,
            policy: wallet ?? undefined,
          }),
    [isCoinLocked, finalPrice, useCoinsEnabled, requestedCoins, maxCoins, availableBalance, wallet],
  )

  const locked = wallet ? lockedCoins(wallet) : 0
  const payOrderHref = orderId
    ? `${ROUTES.account.order(orderId)}${coinSummary.useCoins > 0 ? `?useCoins=${coinSummary.useCoins}` : ''}`
    : `${ROUTES.account.auctions}?tab=WON`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="text-center sm:text-center items-center pr-0">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-amber-500/10 text-amber-500 mb-2">
            <Icon name="emoji_events" className="text-3xl text-amber-500" />
          </div>
          <DialogTitle className="text-xl font-bold text-foreground">
            {isCurrentUserWinner ? t('winnerModal.titleWon') : t('winnerModal.titleConcluded')}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted">
            {isCurrentUserWinner
              ? t('winnerModal.descWon', { code: auctionDisplayCode })
              : t('winnerModal.descConcluded', { code: auctionDisplayCode, price: formatMoney(finalPrice) })}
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
              <span className="text-xs text-muted">{t('winnerModal.finalWinningBid')}</span>
              <strong className="text-base font-bold text-price tabular-nums">{formatMoney(finalPrice)}</strong>
            </div>
            {!isCurrentUserWinner && winnerId && (
              <p className="text-xs text-muted m-0 mt-0.5">
                {t('winnerModal.winner')} <span className="font-mono text-foreground font-medium">{winnerId}</span>
              </p>
            )}
          </div>
        </div>

        {/* Winner payment info */}
        {isCurrentUserWinner && (
          <div className="space-y-3">
            <div className="rounded border border-amber-200 bg-amber-50/60 p-3.5 text-xs text-amber-900 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium flex items-center gap-1.5">
                  <Icon name="schedule" className="text-base text-amber-600" />
                  {t('winnerModal.paymentWindow')}
                </span>
                {isPaid ? (
                  <span className="font-semibold text-success">{t('winnerModal.paid')}</span>
                ) : paymentDeadlineAt ? (
                  <div className="flex items-center gap-1">
                    <CountdownChip endTime={paymentDeadlineAt} size="sm" />
                  </div>
                ) : (
                  <span className="text-muted font-medium">{t('winnerModal.hoursFromSettlement')}</span>
                )}
              </div>
              <p className="m-0 text-muted leading-relaxed">
                {t('winnerModal.escrowNote')}
              </p>
            </div>

            {!isPaid && orderId && (isCoinLocked || walletQuery.loading || wallet) && (
              <div className="rounded border border-line bg-canvas/60 p-3 text-xs space-y-2">
                {isCoinLocked ? (
                  <p className="m-0 flex items-center gap-1.5 text-muted">
                    <Icon name="lock" className="text-base text-amber-600 shrink-0" />
                    <span>{t('winnerModal.coinLockedNote')}</span>
                  </p>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 font-semibold text-foreground cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={useCoinsEnabled && maxCoins > 0}
                          disabled={maxCoins <= 0}
                          onChange={(e) => {
                            const checked = e.target.checked
                            setUseCoinsEnabled(checked)
                            setRequestedCoins(checked ? maxCoins : 0)
                          }}
                          className="size-4 accent-[var(--color-action)] disabled:cursor-not-allowed"
                        />
                        <span className="inline-flex items-center gap-1">
                          <Icon name="monetization_on" className="text-base text-amber-500" />
                          {t('winnerModal.useCoins')}
                        </span>
                      </label>
                      {walletQuery.loading ? (
                        <span className="inline-block h-3.5 w-24 animate-pulse rounded bg-line" />
                      ) : wallet ? (
                        <span className="text-muted tabular-nums">
                          {t('winnerModal.availableCoins')}{' '}
                          <strong className="text-foreground">
                            {t('winnerModal.coinsAmount', { count: formatCoins(wallet.availableBalance) })}
                          </strong>
                        </span>
                      ) : null}
                    </div>

                    {wallet && locked > 0 && (
                      <p className="m-0 text-[11px] text-amber-800 dark:text-amber-300">
                        {t('winnerModal.welcomeCoinsLocked', { count: formatCoins(locked) })}
                      </p>
                    )}

                    {useCoinsEnabled && wallet && maxCoins > 0 && (
                      <div className="space-y-1.5 pt-1 border-t border-line/80">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            max={maxCoins}
                            step={1}
                            aria-label={t('winnerModal.coinsInputAria')}
                            value={coinSummary.useCoins}
                            onChange={(e) => {
                              const parsed = Number(e.target.value)
                              setRequestedCoins(Number.isFinite(parsed) ? parsed : 0)
                            }}
                            className="h-8 min-w-0 flex-1 rounded border border-line bg-surface px-2.5 text-xs font-semibold text-foreground tabular-nums focus:border-action focus:outline-none"
                          />
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={coinSummary.useCoins === maxCoins}
                            onClick={() => setRequestedCoins(maxCoins)}
                            className="h-8 px-2.5 text-xs shrink-0"
                          >
                            {t('winnerModal.maxBtn')}
                          </Button>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-success font-medium tabular-nums">
                            {t('winnerModal.coinDiscount', { amount: formatMoney(coinSummary.coinDiscountAmount) })}
                          </span>
                          <span className="text-foreground font-semibold tabular-nums">
                            {t('winnerModal.payable', { amount: formatMoney(coinSummary.payableAmount) })}
                          </span>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        <DialogFooter className="flex-col sm:flex-row gap-2 pt-2">
          {isCurrentUserWinner ? (
            <>
              <Button variant="secondary" size="sm" asChild className="w-full sm:w-auto">
                <Link to={ROUTES.account.auctions}>{t('winnerModal.viewMyAuctions')}</Link>
              </Button>
              {orderId ? (
                isPaid ? (
                  <Button size="sm" asChild className="w-full sm:w-auto">
                    <Link to={ROUTES.account.order(orderId)}>{t('winnerModal.viewOrder')}</Link>
                  </Button>
                ) : (
                  <Button size="sm" asChild className="w-full sm:w-auto bg-orange-600 hover:bg-orange-700">
                    <Link to={payOrderHref}>
                      <Icon name="payments" className="text-base mr-1" />
                      {t('winnerModal.payNow', { amount: formatMoney(coinSummary.payableAmount) })}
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
                    {loading ? t('winnerModal.preparingOrder') : t('winnerModal.proceedToPayment')}
                  </Link>
                </Button>
              )}
            </>
          ) : (
            <>
              <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
                {t('winnerModal.close')}
              </Button>
              <Button size="sm" asChild className="w-full sm:w-auto">
                <Link to={ROUTES.auctions}>{t('winnerModal.browseOther')}</Link>
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
