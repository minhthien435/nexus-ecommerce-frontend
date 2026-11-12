import { useState, useEffect } from 'react'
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
import Icon from '@/components/common/Icon'
import Badge from '@/components/common/Badge'
import { Button } from '@/components/ui/button'

type InfoTab = 'desc' | 'specs' | 'escrow'

export default function AuctionDetailPage() {
  const { user } = useAuth()
  const { id = '' } = useParams<{ id: string }>()

  // Load initial auction details from API
  const {
    data: auction,
    loading: isLoading,
    error: rawError,
    reload,
  } = useAsync<AuctionDetail>(() => auctionApi.getAuction(id), [id])

  // Realtime Socket.IO hook
  const roomState = useAuctionRoom(
    id,
    {
      currentPrice: auction?.currentPrice,
      endTime: auction?.endTime,
      recentBids: auction?.recentBids,
      highestBidderId: auction?.highestBidderId,
    },
    user?.id
  )

  // Sync data when API detail returns
  const { syncAuctionData } = roomState
  useEffect(() => {
    if (auction) {
      syncAuctionData({
        currentPrice: auction.currentPrice,
        endTime: auction.endTime,
        recentBids: auction.recentBids,
        highestBidderId: auction.highestBidderId,
      })
    }
  }, [auction, syncAuctionData])

  const [activeImageIndex, setActiveImageIndex] = useState(0)
  const [activeTab, setActiveTab] = useState<InfoTab>('desc')

  const error = rawError
    ? rawError instanceof Error
      ? rawError.message
      : 'Could not load auction room details.'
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
        <h2 className="text-xl font-bold text-foreground m-0">Auction room not found</h2>
        <p className="text-sm text-muted m-0">
          {error || 'This auction may have been removed or the URL is incorrect.'}
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Button variant="secondary" size="sm" asChild>
            <Link to={ROUTES.auctions}>Back to auctions</Link>
          </Button>
          <Button size="sm" onClick={reload}>
            Try again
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
            Home
          </Link>
          <span>/</span>
          <Link to={ROUTES.auctions} className="hover:text-foreground">
            Auctions
          </Link>
          <span>/</span>
          <span className="truncate max-w-[200px] sm:max-w-xs text-foreground font-medium">
            {auction.product.name}
          </span>
        </nav>

        <div className="flex items-center gap-2">
          {roomState.isConnected ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Realtime Socket: Connected
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
              <span className="size-1.5 rounded-full bg-amber-500" />
              Connecting Realtime...
            </span>
          )}
        </div>
      </div>

      {/* Main 2-column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: Gallery & Product Details & Seller */}
        <div className="lg:col-span-7 space-y-6">
          {/* Gallery */}
          <div className="space-y-3">
            <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-line bg-surface flex items-center justify-center">
              <img
                src={galleryImages[activeImageIndex] || auction.product.imageUrl}
                alt={auction.product.name}
                className="size-full object-contain p-4"
              />
              <div className="absolute top-3 left-3">
                <Badge variant="live" className="text-xs">
                  <span className="size-2 animate-live-pulse rounded-full bg-white mr-1.5" />
                  NEXUS VERIFIED
                </Badge>
              </div>
            </div>

            {/* Thumbnail selector */}
            {galleryImages.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {galleryImages.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImageIndex(idx)}
                    className={`relative size-16 shrink-0 overflow-hidden rounded-lg border-2 bg-surface transition-all ${
                      activeImageIndex === idx
                        ? 'border-action ring-2 ring-action/20'
                        : 'border-line opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={img} alt="" className="size-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Title & Basic Info */}
          <div className="space-y-2 border-b border-line pb-4">
            <h1 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight m-0 leading-snug">
              {auction.product.name}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
              <span>
                Product Code: <strong className="font-mono text-foreground">{auction.product.slug}</strong>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                <Icon name="verified" className="text-sm" />
                100% Verified Authentic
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
                Description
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
                Specifications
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
                Nexus Escrow Protection
              </button>
            </div>

            <div className="text-sm text-foreground/90 leading-relaxed min-h-[140px]">
              {activeTab === 'desc' && (
                <div className="space-y-3">
                  <p className="m-0">
                    {auction.description ||
                      '100% authentic item, preserved under professional climate-controlled conditions. All photos are captured directly from the physical item on auction.'}
                  </p>
                  <div className="rounded-lg bg-canvas p-3 border border-line text-xs text-muted space-y-1">
                    <div className="font-semibold text-foreground">Condition guarantee:</div>
                    <div>• Physical condition: 99% flawless, fully operational.</div>
                    <div>• Provenance: Officially distributed with complete invoices and provenance documentation.</div>
                  </div>
                </div>
              )}

              {activeTab === 'specs' && (
                <div className="overflow-hidden rounded border border-line">
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-line">
                      {(auction.specs || [
                        { name: 'Model / Item Name', value: auction.product.name },
                        { name: 'Warranty', value: '12 months manufacturer warranty' },
                        { name: 'Condition', value: 'Like New 99%' },
                        { name: 'Packaging', value: 'Original box, all genuine accessories included' },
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
                  <div className="flex items-start gap-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/20 p-3 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200">
                    <Icon name="security" className="text-lg text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block font-semibold mb-0.5">Escrow Payment Protection</strong>
                      Your winning bid payment is held securely in escrow by Nexus. Funds are only released to the seller after you receive and inspect the item within 48 hours.
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="rounded border border-line p-2.5">
                      <strong className="block text-foreground font-medium mb-1">Inspection upon delivery</strong>
                      Unbox and inspect with the courier before signing receipt.
                    </div>
                    <div className="rounded border border-line p-2.5">
                      <strong className="block text-foreground font-medium mb-1">100% Refund guarantee</strong>
                      Immediate full refund if the item is counterfeit or deviates from description.
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Seller Card */}
          <div className="space-y-2 pt-2">
            <h3 className="text-sm font-semibold text-foreground m-0">Seller information</h3>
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
          <BidHistoryTable bids={roomState.bidHistory} />
        </div>
      </div>
    </div>
  )
}
