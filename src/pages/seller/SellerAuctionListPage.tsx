import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { isSampleData, sellerApi, toApiError } from '@/api'
import Breadcrumb from '@/components/common/Breadcrumb'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import Pagination from '@/components/common/Pagination'
import SampleDataNote from '@/components/common/SampleDataNote'
import { SectionError } from '@/components/common/Section'
import CountdownChip from '@/components/auction/CountdownChip'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import SellerNav from '@/components/seller/SellerNav'
import SellerReputationGate from '@/components/seller/SellerReputationGate'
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
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import { formatMoney } from '@/utils/format'
import type { Auction } from '@/types'

type TabKey = 'LIVE' | 'UPCOMING' | 'ENDED'

interface TabOption {
  key: TabKey
  label: string
  icon: string
  emptyTitle: string
  emptyDesc: string
}

const TABS: TabOption[] = [
  {
    key: 'LIVE',
    label: 'Đang diễn ra',
    icon: 'play_arrow',
    emptyTitle: 'Không có phiên đấu giá nào đang diễn ra',
    emptyDesc: 'Các phiên đấu giá đang mở nhận lượt đặt giá sẽ hiển thị tại đây.',
  },
  {
    key: 'UPCOMING',
    label: 'Sắp diễn ra',
    icon: 'schedule',
    emptyTitle: 'Chưa có phiên đấu giá nào sắp diễn ra',
    emptyDesc: 'Lên lịch trước phiên đấu giá để khách hàng có thời gian theo dõi.',
  },
  {
    key: 'ENDED',
    label: 'Đã kết thúc',
    icon: 'history',
    emptyTitle: 'Chưa có phiên đấu giá nào kết thúc',
    emptyDesc: 'Danh sách các phiên đấu giá đã đóng hoặc kết thúc sẽ lưu tại đây.',
  },
]

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function SellerAuctionListPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const rawTab = searchParams.get('tab')?.toUpperCase()
  const currentTab: TabKey = rawTab === 'UPCOMING' || rawTab === 'ENDED' ? rawTab : 'LIVE'
  const page = Math.max(1, Number(searchParams.get('page')) || 1)

  const score = typeof user?.reputationScore === 'number' ? user.reputationScore : 100
  const isBlocked = Boolean(user && score < 50)

  // Dialog kết thúc sớm
  const [endingAuction, setEndingAuction] = useState<Auction | null>(null)
  const [isEndingSubmitting, setIsEndingSubmitting] = useState(false)

  // Fetch danh sách phiên của Seller
  const auctions = useAsync(
    async () => {
      if (isBlocked) return null
      return sellerApi.getMyAuctions({
        sellerId: user?.id,
        status: currentTab === 'UPCOMING' ? 'SCHEDULED' : currentTab,
        page,
        limit: 10,
      })
    },
    [user?.id, currentTab, page, isBlocked],
  )

  const handleTabChange = (nextTab: TabKey) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('tab', nextTab)
      next.set('page', '1')
      return next
    })
  }

  const handlePageChange = (nextPage: number) => {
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
        title: 'Thành công',
        message: `Đã kết thúc sớm phiên đấu giá #${endingAuction.id}.`,
      })
      setEndingAuction(null)
      auctions.reload()
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Lỗi khi kết thúc phiên',
        message: toApiError(err).message,
      })
    } finally {
      setIsEndingSubmitting(false)
    }
  }

  const activeTabConfig = TABS.find((t) => t.key === currentTab) ?? TABS[0]

  return (
    <main className="page-container flex flex-col gap-4 py-4 sm:py-6">
      <Breadcrumb
        items={[
          { label: 'Trang chủ', to: ROUTES.home },
          { label: 'Seller Center', to: ROUTES.seller },
          { label: 'Quản lý phiên đấu giá' },
        ]}
      />

      <div className="grid items-start gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <SellerNav />

        <div className="flex min-w-0 flex-col gap-4">
          {/* Header */}
          <header className="flex flex-col gap-4 rounded border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <h1 className="m-0 text-xl font-semibold sm:text-2xl">Quản lý phiên đấu giá</h1>
              <p className="m-0 mt-1 text-sm text-muted">
                Theo dõi, giám sát và quản lý trạng thái các phiên đấu giá sản phẩm của bạn.
              </p>
            </div>

            <div>
              {isBlocked ? (
                <Button disabled variant="secondary" className="cursor-not-allowed opacity-60">
                  <Icon name="add" className="text-[18px]" />
                  Tạo phiên mới
                </Button>
              ) : (
                <Button asChild>
                  <Link to={ROUTES.sellerAuctionNew}>
                    <Icon name="add" className="text-[18px]" />
                    Tạo phiên mới
                  </Link>
                </Button>
              )}
            </div>
          </header>

          {isSampleData('seller') && <SampleDataNote subject="seller" />}

          {/* Reputation Gate: Nếu điểm uy tín < 50 thì hiện Empty State cảnh báo theo yêu cầu */}
          <SellerReputationGate>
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
                      <span>{tab.label}</span>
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
            ) : !auctions.data || auctions.data.items.length === 0 ? (
              <EmptyState
                icon={activeTabConfig.icon}
                title={activeTabConfig.emptyTitle}
                description={activeTabConfig.emptyDesc}
                action={
                  currentTab !== 'ENDED' ? (
                    <Button asChild>
                      <Link to={ROUTES.sellerAuctionNew}>Tạo phiên đấu giá ngay</Link>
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
                        <th className="py-3 px-4">Sản phẩm / Phiên</th>
                        <th className="py-3 px-4">Giá hiện tại</th>
                        <th className="py-3 px-4 text-center">Lượt bid</th>
                        <th className="py-3 px-4">Thời gian</th>
                        <th className="py-3 px-4 text-center">Trạng thái</th>
                        <th className="py-3 px-4 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {auctions.data.items.map((auction) => {
                        const product = auction.product
                        const image = product?.imageUrl || FALLBACK_PRODUCT_IMAGE
                        const isLive = auction.status === 'LIVE'
                        const isUpcoming = auction.status === 'SCHEDULED' || (auction.status as string) === 'UPCOMING'

                        return (
                          <tr key={auction.id} className="transition-colors hover:bg-canvas/40">
                            {/* Cột 1: Ảnh + Tên */}
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <img
                                  src={image}
                                  alt={product?.name ?? 'Sản phẩm đấu giá'}
                                  className="size-12 shrink-0 rounded border border-line object-cover bg-canvas"
                                  onError={(e) => {
                                    ;(e.currentTarget as HTMLImageElement).src = FALLBACK_PRODUCT_IMAGE
                                  }}
                                />
                                <div className="min-w-0">
                                  <Link
                                    to={ROUTES.auction(auction.id)}
                                    className="font-medium text-foreground hover:text-action hover:underline line-clamp-1"
                                    title={product?.name ?? `Phiên đấu giá #${auction.id}`}
                                  >
                                    {product?.name ?? `Phiên đấu giá #${auction.id}`}
                                  </Link>
                                  <span className="text-xs text-muted block mt-0.5">Mã phiên: #{auction.id}</span>
                                </div>
                              </div>
                            </td>

                            {/* Cột 2: Giá */}
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="font-semibold text-action">
                                {formatMoney(auction.currentPrice || auction.startPrice)}
                              </div>
                              <span className="text-xs text-muted block">
                                {auction.bidCount && auction.bidCount > 0 ? 'Giá cao nhất' : 'Khởi điểm'}
                              </span>
                            </td>

                            {/* Cột 3: Lượt bid */}
                            <td className="py-3 px-4 text-center whitespace-nowrap">
                              <span className="inline-flex items-center rounded-full bg-canvas px-2.5 py-0.5 text-xs font-medium">
                                {auction.bidCount ?? 0}
                              </span>
                            </td>

                            {/* Cột 4: Thời gian */}
                            <td className="py-3 px-4 whitespace-nowrap">
                              {isLive ? (
                                <div className="flex flex-col gap-1 items-start">
                                  <CountdownChip endTime={auction.endTime} size="sm" />
                                  <span className="text-xs text-muted">
                                    Đến {formatDateTime(auction.endTime)}
                                  </span>
                                </div>
                              ) : isUpcoming ? (
                                <div className="text-xs">
                                  <span className="text-muted block">Bắt đầu:</span>
                                  <span className="font-medium">{formatDateTime(auction.startTime)}</span>
                                </div>
                              ) : (
                                <div className="text-xs">
                                  <span className="text-muted block">Kết thúc:</span>
                                  <span className="font-medium">{formatDateTime(auction.endTime)}</span>
                                </div>
                              )}
                            </td>

                            {/* Cột 5: Trạng thái */}
                            <td className="py-3 px-4 text-center whitespace-nowrap">
                              {isLive ? (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-400">
                                  <span className="size-1.5 rounded-full bg-rose-500 animate-pulse" />
                                  LIVE
                                </span>
                              ) : isUpcoming ? (
                                <span className="inline-flex items-center rounded-full bg-amber/20 px-2.5 py-0.5 text-xs font-semibold text-amber-ink">
                                  Sắp mở
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-full bg-canvas px-2.5 py-0.5 text-xs font-medium text-muted">
                                  Kết thúc
                                </span>
                              )}
                            </td>

                            {/* Cột 6: Thao tác */}
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-2">
                                <Button asChild variant="secondary" size="sm">
                                  <Link to={ROUTES.auction(auction.id)}>Xem chi tiết</Link>
                                </Button>

                                {isLive && (
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    onClick={() => setEndingAuction(auction)}
                                  >
                                    Kết thúc sớm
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

                {/* Phân trang */}
                {auctions.data.meta && (
                  <div className="mt-2 flex justify-center">
                    <Pagination meta={auctions.data.meta} onPageChange={handlePageChange} />
                  </div>
                )}
              </div>
            )}
          </SellerReputationGate>
        </div>
      </div>

      {/* Confirmation Dialog kết thúc sớm */}
      <Dialog open={Boolean(endingAuction)} onOpenChange={(open) => !open && setEndingAuction(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-600">
              <Icon name="warning" className="text-[22px]" />
              Xác nhận kết thúc sớm phiên đấu giá
            </DialogTitle>
            <DialogDescription className="pt-2">
              Bạn có chắc chắn muốn kết thúc sớm phiên đấu giá{' '}
              <strong className="text-foreground">
                {endingAuction?.product?.name ?? `#${endingAuction?.id}`}
              </strong>
              ?
              <br />
              Phiên đấu giá sẽ dừng nhận lượt đặt giá ngay lập tức và xác định người trả giá cao nhất làm người chiến thắng.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="secondary"
              disabled={isEndingSubmitting}
              onClick={() => setEndingAuction(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isEndingSubmitting}
              onClick={handleEndEarlyConfirm}
            >
              {isEndingSubmitting ? 'Đang xử lý...' : 'Xác nhận kết thúc'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  )
}
