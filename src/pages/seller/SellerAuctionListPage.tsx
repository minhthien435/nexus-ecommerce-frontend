import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { isSampleData, sellerApi, sellerShopApi, toApiError } from '@/api'
import Breadcrumb from '@/components/common/Breadcrumb'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import Pagination from '@/components/common/Pagination'
import SampleDataNote from '@/components/common/SampleDataNote'
import { SectionError } from '@/components/common/Section'
import CountdownChip from '@/components/auction/CountdownChip'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import EditAuctionDialog from '@/components/seller/EditAuctionDialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  MIN_ORDER_NET_SUBTOTAL_FOR_REPUTATION,
  MIN_SELLER_REPUTATION,
  ORDER_COMPLETION_REWARD_POINTS,
  REPUTATION_BUYER_COOLDOWN_DAYS,
  SHOP_PROFILE_COMPLETION_REWARD_POINTS,
} from '@/constants/business'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import { formatDateTime, formatMoney, formatVND } from '@/utils/format'
import { getShopAuctionBlockReasonI18n } from '@/utils/sellerReputation'
import type { Auction } from '@/types'

type TabKey = 'LIVE' | 'UPCOMING' | 'ENDED' | 'CANCELLED'

const TABS: { key: TabKey; icon: string }[] = [
  { key: 'LIVE', icon: 'play_arrow' },
  { key: 'UPCOMING', icon: 'schedule' },
  { key: 'ENDED', icon: 'history' },
  { key: 'CANCELLED', icon: 'cancel' },
]

export default function SellerAuctionListPage() {
  const { t } = useTranslation('seller')
  const { user } = useAuth()
  const { showToast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const rawTab = searchParams.get('tab')?.toUpperCase()
  const currentTab: TabKey =
    rawTab === 'UPCOMING' || rawTab === 'ENDED' || rawTab === 'CANCELLED' ? rawTab : 'LIVE'
  const page = Math.max(1, Number(searchParams.get('page')) || 1)

  // Kiểm tra điểm uy tín thật của shop 1 lần để khóa nút tạo phiên mới (vẫn cho xem & End early / Cancel phiên cũ)
  const myShop = useAsync(() => sellerShopApi.getMyShop(), [])
  const shopLoaded = myShop.data !== undefined
  const blockReasonI18n = shopLoaded ? getShopAuctionBlockReasonI18n(myShop.data) : null
  const shopBlockReason = blockReasonI18n
    ? blockReasonI18n.status
      ? t(blockReasonI18n.key, {
          status: t(`shop.status.${blockReasonI18n.status}` as 'shop.status.ACTIVE').toLowerCase(),
        })
      : blockReasonI18n.params
        ? t(blockReasonI18n.key as never, blockReasonI18n.params)
        : t(blockReasonI18n.key as never)
    : null
  const isCreateBlocked = (myShop.loading && !shopLoaded) || Boolean(shopBlockReason)
  const orderRule = t('reputation.orderRewardRule', {
    points: ORDER_COMPLETION_REWARD_POINTS,
    minSubtotal: formatVND(MIN_ORDER_NET_SUBTOTAL_FOR_REPUTATION),
    days: REPUTATION_BUYER_COOLDOWN_DAYS,
  })

  // Early end confirmation dialog
  const [endingAuction, setEndingAuction] = useState<Auction | null>(null)
  const [isEndingSubmitting, setIsEndingSubmitting] = useState(false)

  // Cancel auction confirmation dialog (A5)
  const [cancellingAuction, setCancellingAuction] = useState<Auction | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [isCancelSubmitting, setIsCancelSubmitting] = useState(false)

  // Sửa phiên chưa bắt đầu (B1)
  const [editingAuction, setEditingAuction] = useState<Auction | null>(null)

  // Local optimistic items state
  const [itemsOverride, setItemsOverride] = useState<Auction[] | null>(null)

  // Fetch Seller auctions (luôn tải để seller điểm thấp vẫn quản lý được phiên đang chạy / sắp mở)
  const auctions = useAsync(
    async () =>
      sellerApi.getMyAuctions({
        sellerId: user?.id,
        status: currentTab === 'UPCOMING' ? 'SCHEDULED' : currentTab,
        page,
        limit: 10,
      }),
    [user?.id, currentTab, page],
  )

  const handleTabChange = (nextTab: TabKey) => {
    setItemsOverride(null)
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('tab', nextTab)
      next.set('page', '1')
      return next
    })
  }

  const handlePageChange = (nextPage: number) => {
    setItemsOverride(null)
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('page', String(nextPage))
      return next
    })
  }

  const handleEndEarlyConfirm = async () => {
    if (!endingAuction) return
    try {
      setIsEndingSubmitting(true)
      await sellerApi.endAuctionEarly(endingAuction.id)
      showToast({
        type: 'success',
        title: t('auctions.list.toastEndSuccessTitle'),
        message: t('auctions.list.toastEndSuccessMsg', { name: endingAuction.product?.name ?? t('auctions.list.auctionFallback') }),
      })
      setItemsOverride((prev) => {
        const base = prev ?? auctions.data?.items ?? []
        return base.map((a) => (a.id === endingAuction.id ? { ...a, status: 'ENDED' as const } : a))
      })
      setEndingAuction(null)
    } catch (err) {
      showToast({
        type: 'error',
        title: t('auctions.list.toastEndErrorTitle'),
        message: toApiError(err).message,
      })
    } finally {
      setIsEndingSubmitting(false)
    }
  }

  const handleCancelConfirm = async () => {
    if (!cancellingAuction) return
    try {
      setIsCancelSubmitting(true)
      await sellerApi.cancelAuction(cancellingAuction.id, cancelReason)
      showToast({
        type: 'success',
        title: t('auctions.list.toastCancelSuccessTitle'),
        message: t('auctions.list.toastCancelSuccessMsg', { name: cancellingAuction.product?.name ?? t('auctions.list.auctionFallback') }),
      })
      setItemsOverride((prev) => {
        const base = prev ?? auctions.data?.items ?? []
        return base.filter((a) => a.id !== cancellingAuction.id)
      })
      setCancellingAuction(null)
      setCancelReason('')
    } catch (err) {
      showToast({
        type: 'error',
        title: t('auctions.list.toastCancelErrorTitle'),
        message: toApiError(err).message,
      })
    } finally {
      setIsCancelSubmitting(false)
    }
  }

  // Lưu xong: thay đúng dòng đó bằng phiên BE trả về (giữ ảnh / tên sản phẩm nếu BE thiếu), không tải lại danh sách
  const handleAuctionSaved = (updated: Auction) => {
    setItemsOverride((prev) => {
      const base = prev ?? auctions.data?.items ?? []
      return base.map((a) =>
        a.id === updated.id || a.id === editingAuction?.id ? { ...a, ...updated, product: updated.product ?? a.product } : a,
      )
    })
    showToast({ type: 'success', title: t('auctions.list.toastUpdateSuccessTitle'), message: updated.product?.name ?? editingAuction?.product?.name })
  }

  const activeTabConfig = TABS.find((tabItem) => tabItem.key === currentTab) ?? TABS[0]

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-4">
      <Breadcrumb
        items={[
          { label: t('common.home'), to: ROUTES.home },
          { label: t('hubLabel'), to: ROUTES.seller },
          { label: t('auctions.list.breadcrumb') },
        ]}
      />

      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex min-w-0 flex-col gap-4">
          {/* Header */}
          <header className="flex flex-col gap-4 rounded border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <h1 className="m-0 text-xl font-semibold sm:text-2xl">{t('auctions.list.title')}</h1>
              <p className="m-0 mt-1 text-sm text-muted">
                {t('auctions.list.subtitle')}
              </p>
            </div>

            <div className="flex flex-col items-start gap-1 sm:items-end">
              {isCreateBlocked ? (
                <>
                  <Button
                    disabled
                    variant="secondary"
                    className="cursor-not-allowed opacity-60"
                    title={shopBlockReason ?? t('auctions.blockReason.checkingReputation')}
                  >
                    <Icon name="add" className="text-[18px]" />
                    {t('auctions.list.createBtn')}
                  </Button>
                  <span className="text-xs text-muted sm:text-right">
                    {shopBlockReason ?? t('auctions.blockReason.checkingEligibility')}
                  </span>
                </>
              ) : (
                <Button asChild>
                  <Link to={ROUTES.sellerAuctionNew}>
                    <Icon name="add" className="text-[18px]" />
                    {t('auctions.list.createBtn')}
                  </Link>
                </Button>
              )}
            </div>
          </header>

          {shopBlockReason && (
            <aside
              role="status"
              className="flex flex-col gap-2 rounded border border-amber/50 bg-amber/10 p-4 text-sm text-ink sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <Icon name="warning" className="mt-0.5 shrink-0 text-[20px] text-amber-on-white" />
                <div className="space-y-1">
                  <p className="m-0 font-semibold">{t('auctions.list.lockedTitle', { reason: shopBlockReason })}</p>
                  <p className="m-0 text-xs text-muted">
                    {t('auctions.list.lockedDesc', {
                      min: MIN_SELLER_REPUTATION,
                      profilePoints: SHOP_PROFILE_COMPLETION_REWARD_POINTS,
                      orderRule,
                    })}
                  </p>
                </div>
              </div>
              <Button asChild size="sm" variant="secondary" className="shrink-0 self-start sm:self-center">
                <Link to={myShop.data ? ROUTES.sellerShop : ROUTES.sellerRegister}>
                  {myShop.data ? t('auctions.list.goToShop') : t('auctions.list.openShop')}
                </Link>
              </Button>
            </aside>
          )}

          {isSampleData('seller') && <SampleDataNote subject="seller" />}

            {/* Tabs */}
            <div className="flex border-b border-line bg-surface px-4 pt-2">
              <div className="flex gap-2">
                {TABS.map((tab) => {
                  const isActive = currentTab === tab.key
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => handleTabChange(tab.key)}
                      className={cn(
                        'relative flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors',
                        isActive
                          ? 'border-action font-semibold text-action'
                          : 'border-transparent text-muted hover:text-foreground',
                      )}
                    >
                      {tab.key === 'LIVE' && (
                        <span className="size-2 rounded-full bg-rose-500 animate-live-pulse" />
                      )}
                      <span>{t(`auctions.list.tabs.${tab.key}.label` as never)}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Content Area */}
            {auctions.loading ? (
              <div className="flex flex-col gap-3 rounded border border-line bg-surface p-6">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex animate-pulse items-center gap-4 py-3 border-b border-line last:border-b-0">
                    <div className="size-14 rounded bg-canvas shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-1/3 rounded bg-canvas" />
                      <div className="h-3 w-1/4 rounded bg-canvas" />
                    </div>
                    <div className="h-8 w-24 rounded bg-canvas" />
                  </div>
                ))}
              </div>
            ) : auctions.error ? (
              <SectionError error={auctions.error} onRetry={auctions.reload} />
            ) : (!auctions.data && !itemsOverride) || (itemsOverride ?? auctions.data?.items ?? []).length === 0 ? (
              <EmptyState
                icon={activeTabConfig.icon}
                title={t(`auctions.list.tabs.${activeTabConfig.key}.emptyTitle` as never)}
                description={t(`auctions.list.tabs.${activeTabConfig.key}.emptyDesc` as never)}
                action={
                  currentTab !== 'ENDED' && currentTab !== 'CANCELLED' ? (
                    <Button asChild>
                      <Link to={ROUTES.sellerAuctionNew}>{t('auctions.list.scheduleNowBtn')}</Link>
                    </Button>
                  ) : undefined
                }
                className="rounded border border-line bg-surface p-8 sm:p-12 text-center"
              />
            ) : (
              <div className="flex flex-col gap-4">
                {/* Desktop Table */}
                <div className="overflow-x-auto rounded border border-line bg-surface">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-line bg-canvas/50 text-xs font-semibold text-muted uppercase tracking-wider">
                        <th className="py-3 px-4">{t('auctions.list.colProductLot')}</th>
                        <th className="py-3 px-4">{t('auctions.list.colCurrentPrice')}</th>
                        <th className="py-3 px-4 text-center">{t('auctions.list.colBids')}</th>
                        <th className="py-3 px-4">{t('auctions.list.colTimeline')}</th>
                        <th className="py-3 px-4 text-center">{t('auctions.list.colStatus')}</th>
                        <th className="py-3 px-4 text-right">{t('auctions.list.colActions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {(itemsOverride ?? auctions.data?.items ?? []).map((auction) => {
                        const product = auction.product
                        const image = product?.imageUrl || FALLBACK_PRODUCT_IMAGE
                        const isLive = auction.status === 'LIVE'
                        const isUpcoming = auction.status === 'SCHEDULED' || (auction.status as string) === 'UPCOMING'
                        const isEnded = ['ENDED', 'SETTLED', 'FAILED', 'CANCELLED'].includes(auction.status)

                        return (
                          <tr key={auction.id} className="transition-colors hover:bg-canvas/40">
                            {/* Column 1: Image + Name */}
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <img
                                  src={image}
                                  alt={product?.name ?? t('auctions.list.auctionItemAlt')}
                                  className="size-12 shrink-0 rounded border border-line object-cover bg-canvas"
                                  onError={(e) => {
                                    ;(e.currentTarget as HTMLImageElement).src = FALLBACK_PRODUCT_IMAGE
                                  }}
                                />
                                <div className="min-w-0">
                                  <Link
                                    to={ROUTES.auction(auction.id)}
                                    className="font-medium text-foreground hover:text-action hover:underline line-clamp-1"
                                    title={product?.name ?? t('auctions.list.untitledAuction')}
                                  >
                                    {product?.name ?? t('auctions.list.untitledAuction')}
                                  </Link>
                                </div>
                              </div>
                            </td>

                            {/* Column 2: Price */}
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="font-semibold text-action">
                                {formatMoney(auction.currentPrice || auction.startPrice)}
                              </div>
                              <span className="text-xs text-muted block">
                                {auction.bidCount && auction.bidCount > 0
                                  ? t('auctions.list.highestBid')
                                  : t('auctions.list.startingPrice')}
                              </span>
                            </td>

                            {/* Column 3: Bid Count */}
                            <td className="py-3 px-4 text-center whitespace-nowrap">
                              <span className="inline-flex items-center rounded-full bg-canvas px-2.5 py-0.5 text-xs font-medium">
                                {auction.bidCount ?? 0}
                              </span>
                            </td>

                            {/* Column 4: Timeline */}
                            <td className="py-3 px-4 whitespace-nowrap">
                              {isLive ? (
                                <div className="flex flex-col gap-1 items-start">
                                  <CountdownChip endTime={auction.endTime} size="sm" />
                                  <span className="text-xs text-muted">
                                    {t('auctions.list.until', { date: formatDateTime(auction.endTime) })}
                                  </span>
                                </div>
                              ) : isUpcoming ? (
                                <div className="flex flex-col gap-1 items-start">
                                  {/* Đếm tới giờ mở phiên, giống tab Live đếm tới giờ kết thúc */}
                                  <CountdownChip endTime={auction.startTime} size="sm" endedLabel={t('auctions.list.startingChip')} />
                                  <span className="text-xs text-muted">
                                    {t('auctions.list.startsAt', { date: formatDateTime(auction.startTime) })}
                                  </span>
                                </div>
                              ) : (
                                <div className="text-xs">
                                  <span className="text-muted block">{t('auctions.list.endedLabel')}</span>
                                  <span className="font-medium">{formatDateTime(auction.endTime)}</span>
                                </div>
                              )}
                            </td>

                            {/* Column 5: Status */}
                            <td className="py-3 px-4 text-center whitespace-nowrap">
                              {isLive ? (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                                  <span className="size-1.5 rounded-full bg-rose-500 animate-pulse" />
                                  {t('auctions.list.status.LIVE')}
                                </span>
                              ) : isUpcoming ? (
                                <span className="inline-flex items-center rounded-full bg-amber/20 px-2.5 py-0.5 text-xs font-semibold text-amber-ink">
                                  {t('auctions.list.status.UPCOMING')}
                                </span>
                              ) : auction.status === 'SETTLED' ? (
                                <span className="inline-flex items-center rounded-full bg-success/10 px-2.5 py-0.5 text-xs font-semibold text-success">
                                  {t('auctions.list.status.SETTLED')}
                                </span>
                              ) : auction.status === 'FAILED' ? (
                                <span className="inline-flex items-center rounded-full bg-amber/10 px-2.5 py-0.5 text-xs font-medium text-amber-on-white">
                                  {t('auctions.list.status.FAILED')}
                                </span>
                              ) : auction.status === 'CANCELLED' ? (
                                <span className="inline-flex items-center rounded-full bg-rose-500/10 px-2.5 py-0.5 text-xs font-medium text-danger">
                                  {t('auctions.list.status.CANCELLED')}
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-full bg-canvas px-2.5 py-0.5 text-xs font-medium text-muted">
                                  {t('auctions.list.status.ENDED')}
                                </span>
                              )}
                            </td>

                            {/* Column 6: Actions */}
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-2">
                                <Button asChild variant="secondary" size="sm">
                                  <Link to={ROUTES.auction(auction.id)}>{t('auctions.list.viewDetails')}</Link>
                                </Button>

                                {isLive && (
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    onClick={() => setEndingAuction(auction)}
                                  >
                                    {t('auctions.list.endEarly')}
                                  </Button>
                                )}

                                {/* B1: chỉ sửa được khi phiên chưa tới giờ bắt đầu (BE trả AUCTION_ALREADY_STARTED) */}
                                {isUpcoming && (
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => setEditingAuction(auction)}
                                  >
                                    <Icon name="edit" className="text-[16px]" />
                                    {t('auctions.list.edit')}
                                  </Button>
                                )}

                                {!isEnded && (!auction.bidCount || auction.bidCount === 0) && (
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    className="text-danger hover:text-danger hover:border-danger/60"
                                    onClick={() => {
                                      setCancellingAuction(auction)
                                      setCancelReason('')
                                    }}
                                  >
                                    {t('auctions.list.cancel')}
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {auctions.data?.meta && (
                  <div className="mt-2 flex justify-center">
                    <Pagination meta={auctions.data.meta} onPageChange={handlePageChange} />
                  </div>
                )}
              </div>
            )}
        </div>
      </div>

      <EditAuctionDialog
        auction={editingAuction}
        onOpenChange={(open) => !open && setEditingAuction(null)}
        onSaved={handleAuctionSaved}
      />

      {/* Confirmation Dialog for Early End */}
      <Dialog open={Boolean(endingAuction)} onOpenChange={(open) => !open && setEndingAuction(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-600">
              <Icon name="warning" className="text-[22px]" />
              {t('auctions.list.endModal.title')}
            </DialogTitle>
            <DialogDescription className="pt-2">
              {t('auctions.list.endModal.descLine1Prefix')}{' '}
              <strong className="text-foreground">
                {endingAuction?.product?.name ?? t('auctions.list.endModal.descFallback')}
              </strong>
              ?
              <br />
              {t('auctions.list.endModal.descLine2')}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="secondary"
              disabled={isEndingSubmitting}
              onClick={() => setEndingAuction(null)}
            >
              {t('auctions.list.endModal.cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isEndingSubmitting}
              onClick={handleEndEarlyConfirm}
            >
              {isEndingSubmitting ? t('auctions.list.endModal.processing') : t('auctions.list.endModal.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog for Cancel Auction (A5) */}
      <Dialog open={Boolean(cancellingAuction)} onOpenChange={(open) => !open && setCancellingAuction(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-danger">
              <Icon name="cancel" className="text-[22px]" />
              {t('auctions.list.cancelModal.title')}
            </DialogTitle>
            <DialogDescription className="pt-2">
              {t('auctions.list.cancelModal.descLine1Prefix')}{' '}
              <strong className="text-foreground">
                {cancellingAuction?.product?.name ?? t('auctions.list.cancelModal.descFallback')}
              </strong>
              ?
              <br />
              {t('auctions.list.cancelModal.descLine2')}
            </DialogDescription>
          </DialogHeader>

          <div className="py-2">
            <label htmlFor="cancel-reason" className="text-xs font-semibold text-ink block mb-1">
              {t('auctions.list.cancelModal.reasonLabel')}
            </label>
            <textarea
              id="cancel-reason"
              rows={3}
              maxLength={500}
              placeholder={t('auctions.list.cancelModal.reasonPlaceholder')}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="w-full rounded border border-line bg-surface p-2 text-sm text-foreground focus:border-action focus:outline-none"
            />
            <span className="text-[11px] text-muted text-right block mt-0.5">{cancelReason.length}/500</span>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="secondary"
              disabled={isCancelSubmitting}
              onClick={() => setCancellingAuction(null)}
            >
              {t('auctions.list.cancelModal.keep')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isCancelSubmitting}
              onClick={handleCancelConfirm}
            >
              {isCancelSubmitting ? t('auctions.list.cancelModal.cancelling') : t('auctions.list.cancelModal.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
