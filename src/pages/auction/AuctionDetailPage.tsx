import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams, Link } from 'react-router'
import { auctionApi } from '@/api'
import { useAsync } from '@/hooks/useAsync'
import { useAuctionRoom } from '@/hooks/useAuctionRoom'
import { useAuth } from '@/hooks/useAuth'
import type { AuctionDetail } from '@/api/auction.api'
import { ROUTES } from '@/constants/routes'
import BiddingConsole from '@/components/auction/BiddingConsole'
import BidHistoryTable from '@/components/auction/BidHistoryTable'
import AuctionSellerCard from '@/components/auction/AuctionSellerCard'
import AuctionShowcase360 from '@/components/auction/AuctionShowcase360'
import Icon from '@/components/common/Icon'
import Badge from '@/components/common/Badge'
import { Button } from '@/components/ui/button'

type InfoTab = 'desc' | 'specs' | 'escrow'

const CLOSED_STATUSES: readonly string[] = ['SETTLED', 'FAILED', 'CANCELLED']

export default function AuctionDetailPage() {
  const { t } = useTranslation('auction')
  const { user } = useAuth()
  const { id = '' } = useParams<{ id: string }>()

  // Load initial auction details from API
  const {
    data: auction,
    loading: isLoading,
    error: rawError,
    reload,
  } = useAsync<AuctionDetail>(() => auctionApi.getAuction(id), [id])

  // Realtime Socket.IO hook (truyền auction.auctionId UUID theo hợp đồng BE 51ed6a3).
  // Chỉ vào phòng khi đã tải xong phiên: trước đây vào bằng mã trên URL rồi đổi sang UUID, lệnh rời phòng cũ
  // (cùng 1 phòng ở BE) có thể tới sau lệnh vào phòng mới nên bị đá khỏi phòng, phải F5 mới thấy giá mới.
  const roomSessionId = auction ? auction.auctionId || auction.id : ''
  const roomState = useAuctionRoom(
    roomSessionId,
    {
      currentPrice: auction?.currentPrice,
      startTime: auction?.startTime,
      endTime: auction?.endTime,
      recentBids: auction?.recentBids,
      highestBidderId: auction?.highestBidderId,
    },
    user?.id
  )

  // Sync data when API detail returns
  const { syncAuctionData, phase } = roomState
  useEffect(() => {
    if (auction) {
      syncAuctionData({
        currentPrice: auction.currentPrice,
        startTime: auction.startTime,
        endTime: auction.endTime,
        recentBids: auction.recentBids,
        highestBidderId: auction.highestBidderId,
      })
    }
  }, [auction, syncAuctionData])

  // Dự phòng polling mỗi 5s khi socket chưa kết nối được, kết nối thành công thì dừng (A2)
  useEffect(() => {
    if (roomState.isConnected || !auction) return
    const interval = setInterval(() => {
      reload()
    }, 5000)
    return () => clearInterval(interval)
  }, [roomState.isConnected, auction, reload])

  // Đồng hồ chuyển giai đoạn (tới giờ mở phiên / hết giờ): tải lại để lấy trạng thái, giá, người dẫn đầu mới.
  // Chờ một chút cho BE kịp chuyển trạng thái
  // (Bỏ qua lần đầu có dữ liệu: lúc chưa tải xong, đồng hồ chưa có mốc giờ nên giai đoạn chưa đúng)
  const hasAuction = Boolean(auction)
  const previousPhase = useRef<typeof phase | null>(null)
  useEffect(() => {
    if (!hasAuction) return
    const before = previousPhase.current
    previousPhase.current = phase
    if (before === null || before === phase) return
    const timer = setTimeout(reload, 1500)
    return () => clearTimeout(timer)
  }, [hasAuction, phase, reload])

  // Seller vừa sửa phiên (socket auction:updated): đồng hồ đã cập nhật, tải lại để lấy giá khởi điểm / bước giá mới
  const { updateVersion } = roomState
  useEffect(() => {
    if (updateVersion > 0) reload()
  }, [updateVersion, reload])

  // Quay lại tab (vd. vừa sửa giờ phiên ở tab Seller): tải lại cho chắc (máy khác / socket mất kết nối thì không nhận auction:updated).
  // Phiên đã đóng hẳn thì thôi. focus và visibilitychange hay bắn cùng lúc nên cách nhau tối thiểu 3 giây
  const isClosed = auction ? CLOSED_STATUSES.includes(auction.status) : true
  const lastFocusReload = useRef(0)
  useEffect(() => {
    if (isClosed) return
    const refresh = () => {
      if (document.visibilityState !== 'visible') return
      const now = Date.now()
      if (now - lastFocusReload.current < 3000) return
      lastFocusReload.current = now
      reload()
    }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [isClosed, reload])

  const [activeTab, setActiveTab] = useState<InfoTab>('desc')

  const error = rawError
    ? rawError instanceof Error
      ? rawError.message
      : t('detail.loadErrorFallback')
    : null

  if (isLoading && !auction) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-7xl animate-pulse space-y-6">
        <div className="h-4 w-48 rounded bg-line/60" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4">
            <div className="aspect-square w-full rounded-lg bg-line/60" />
            <div className="h-6 w-3/4 rounded bg-line/60" />
            <div className="h-32 w-full rounded bg-line/60" />
          </div>
          <div className="lg:col-span-5 space-y-4">
            <div className="h-80 w-full rounded-lg bg-line/60" />
            <div className="h-48 w-full rounded-lg bg-line/60" />
          </div>
        </div>
      </div>
    )
  }

  if (error || !auction) {
    return (
      <div className="container mx-auto px-4 py-16 max-w-lg text-center space-y-4">
        <Icon name="error" className="mx-auto text-4xl text-rose-500" />
        <h2 className="text-xl font-bold text-foreground m-0">{t('detail.notFoundTitle')}</h2>
        <p className="text-sm text-muted m-0">
          {error || t('detail.notFoundDesc')}
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Button variant="secondary" size="sm" asChild>
            <Link to={ROUTES.auctions}>{t('detail.backToAuctions')}</Link>
          </Button>
          <Button size="sm" onClick={reload}>
            {t('detail.retry')}
          </Button>
        </div>
      </div>
    )
  }

  const galleryImages =
    auction.images && auction.images.length > 0
      ? auction.images
      : [auction.product.imageUrl]

  return (
    <div className="container mx-auto px-4 py-6 max-w-7xl space-y-6">
      {/* Breadcrumb & Connection Status */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <nav className="flex items-center gap-1.5" aria-label="Breadcrumb">
          <Link to={ROUTES.home} className="hover:text-foreground">
            {t('detail.breadcrumb.home')}
          </Link>
          <span>/</span>
          <Link to={ROUTES.auctions} className="hover:text-foreground">
            {t('detail.breadcrumb.auctions')}
          </Link>
          <span>/</span>
          <span className="truncate max-w-[200px] sm:max-w-xs text-foreground font-medium">
            {auction.product.name}
          </span>
        </nav>

        <div className="flex items-center gap-2">
          {roomState.isConnected ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
              <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {t('detail.socketConnected')}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-on-white">
              <span className="size-1.5 rounded-full bg-amber-500" />
              {t('detail.socketConnecting')}
            </span>
          )}
        </div>
      </div>

      {/* Main 2-column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: Gallery & Product Details & Seller */}
        <div className="lg:col-span-7 space-y-6">
          {/* Khung xem sản phẩm (A7): file 3D → ảnh xoay 360° → ảnh thường, tuỳ sản phẩm có gì */}
          <AuctionShowcase360
            name={auction.product.name}
            images={galleryImages}
            media360={auction.media360}
            badge={
              <Badge variant="live" className="text-xs">
                <span className="size-2 animate-live-pulse rounded-full bg-white mr-1.5" />
                {t('detail.verifiedBadge')}
              </Badge>
            }
          />

          {/* Title & Basic Info */}
          <div className="space-y-2 border-b border-line pb-4">
            <h1 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight m-0 leading-snug">
              {auction.product.name}
            </h1>
            {/* Bỏ "Product Code: <slug>": slug là đường dẫn dài, không phải mã sản phẩm */}
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
              <span className="flex items-center gap-1 text-emerald-700 font-medium">
                <Icon name="verified" className="text-sm" />
                {t('detail.verifiedAuthentic')}
              </span>
            </div>
          </div>

          {/* Tabs: Description & Specs & Escrow */}
          <div className="space-y-4">
            <div className="flex border-b border-line gap-4 text-sm font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab('desc')}
                className={`pb-2.5 border-b-2 transition-colors ${
                  activeTab === 'desc'
                    ? 'border-action text-action'
                    : 'border-transparent text-muted hover:text-foreground'
                }`}
              >
                {t('detail.tabs.desc')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('specs')}
                className={`pb-2.5 border-b-2 transition-colors ${
                  activeTab === 'specs'
                    ? 'border-action text-action'
                    : 'border-transparent text-muted hover:text-foreground'
                }`}
              >
                {t('detail.tabs.specs')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('escrow')}
                className={`pb-2.5 border-b-2 transition-colors ${
                  activeTab === 'escrow'
                    ? 'border-action text-action'
                    : 'border-transparent text-muted hover:text-foreground'
                }`}
              >
                {t('detail.tabs.escrow')}
              </button>
            </div>

            <div className="text-sm text-foreground/90 leading-relaxed min-h-[140px]">
              {activeTab === 'desc' && (
                <div className="space-y-3">
                  <p className="m-0">
                    {auction.description || t('detail.descFallback')}
                  </p>
                  <div className="rounded-lg bg-canvas p-3 border border-line text-xs text-muted space-y-1">
                    <div className="font-semibold text-foreground">{t('detail.conditionGuaranteeTitle')}</div>
                    <div>{t('detail.conditionPhysical')}</div>
                    <div>{t('detail.conditionProvenance')}</div>
                  </div>
                </div>
              )}

              {activeTab === 'specs' && (
                <div className="overflow-hidden rounded border border-line">
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-line">
                      {(auction.specs || [
                        { name: t('detail.fallbackSpecs.modelName'), value: auction.product.name },
                        { name: t('detail.fallbackSpecs.warranty'), value: t('detail.fallbackSpecs.warrantyValue') },
                        { name: t('detail.fallbackSpecs.condition'), value: t('detail.fallbackSpecs.conditionValue') },
                        { name: t('detail.fallbackSpecs.packaging'), value: t('detail.fallbackSpecs.packagingValue') },
                      ]).map((spec, i) => (
                        <tr key={i} className="hover:bg-canvas/50">
                          <td className="py-2.5 px-4 font-medium text-muted w-1/3 bg-canvas/30">
                            {spec.name}
                          </td>
                          <td className="py-2.5 px-4 text-foreground font-semibold">{spec.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'escrow' && (
                <div className="space-y-3 text-xs text-muted">
                  <div className="flex items-start gap-2.5 rounded-lg bg-emerald-50 p-3 border border-emerald-200 text-emerald-900">
                    <Icon name="security" className="text-lg text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block font-semibold mb-0.5">{t('detail.escrowTitle')}</strong>
                      {t('detail.escrowDesc')}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="rounded border border-line p-2.5">
                      <strong className="block text-foreground font-medium mb-1">{t('detail.escrowInspectionTitle')}</strong>
                      {t('detail.escrowInspectionDesc')}
                    </div>
                    <div className="rounded border border-line p-2.5">
                      <strong className="block text-foreground font-medium mb-1">{t('detail.escrowRefundTitle')}</strong>
                      {t('detail.escrowRefundDesc')}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Seller Card */}
          <div className="space-y-2 pt-2">
            <h3 className="text-sm font-semibold text-foreground m-0">{t('detail.sellerInfoTitle')}</h3>
            <AuctionSellerCard
              seller={auction.seller}
              productSlug={auction.product.slug}
              isOwnAuction={Boolean(user && auction.seller.id === user.id)}
            />
          </div>
        </div>

        {/* RIGHT COLUMN: Bidding Console (Sticky) & Bid History */}
        <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-20">
          {/* Realtime Bidding Console */}
          <BiddingConsole auction={auction} roomState={roomState} />

          {/* Realtime Bid History */}
          <BidHistoryTable
            bids={roomState.bidHistory}
            auctionId={auction.id}
            totalBids={Math.max(auction.bidCount ?? 0, roomState.bidHistory.length)}
          />
        </div>
      </div>
    </div>
  )
}
