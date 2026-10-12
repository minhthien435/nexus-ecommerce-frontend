import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { landingApi } from '@/api'
import CountdownChip from '@/components/auction/CountdownChip'
import { TRUST_LEVELS } from '@/constants/business'
import { ROUTES } from '@/constants/routes'
import { useCountdown } from '@/hooks/useCountdown'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { useShopActions } from '@/hooks/useShopActions'
import { cn } from '@/utils/cn'
import { formatCompact, formatVND, secondsUntil } from '@/utils/format'
import HeroVideo from './HeroVideo'

const SIMULATED_BID_INTERVAL_MS = 9000
const BID_TOAST_MS = 3500
// BR-05.3 chống bắn tỉa: bid trong 30 giây cuối thì cộng 60 giây, tối đa 10 lần
const ANTI_SNIPING_WINDOW_SECONDS = 30
const ANTI_SNIPING_EXTENSION_SECONDS = 60
const ANTI_SNIPING_MAX_EXTENSIONS = 10
// Đường sáng cam chạy vòng quanh các sản phẩm trên stage
const STAGE_PATH = 'M70 70 C 220 10, 380 10, 520 60 S 600 300, 500 400 S 200 470, 90 390 S -10 150, 70 70'
const MASKED_BIDDERS = ['N***h', 'T***n', 'H***g', 'L***n', 'P***c', 'M***i', 'Q***g']

export default function HeroSection() {
  const [stats, setStats] = useState(null)
  const reducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    landingApi.getPlatformStats().then(setStats).catch(() => setStats(null))
  }, [])

  return (
    <section className="border-b border-line bg-surface" aria-labelledby="hero-title">
      <div className="container grid items-center gap-8 py-8 sm:py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,620px)] lg:gap-12">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded bg-brand-tint px-2.5 py-1 text-xs font-semibold text-action">
            <CheckIcon />
            Vietnam&apos;s verified marketplace &amp; live auctions
          </span>
          <h1
            id="hero-title"
            className="mt-4 mb-0 text-[36px] leading-[1.15] font-bold tracking-[-0.02em] sm:text-[60px]"
          >
            <span className="block text-balance">Shop smart.</span>
            <span className="block text-balance text-action">Bid at the right price.</span>
          </h1>
          <p className="mt-4 mb-0 max-w-[520px] text-[15px] text-muted sm:text-base">
            Buy from trusted sellers or join live auctions with transparent bidding, escrow-protected payments and
            fast nationwide delivery.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="#products" className="btn btn-primary h-11 flex-1 px-6 text-[15px] sm:flex-none">
              Explore Products
            </a>
            <a href="#auctions" className="btn btn-secondary h-11 flex-1 px-6 text-[15px] sm:flex-none">
              <span className="live-dot" />
              Live Auctions
            </a>
          </div>
          <ul className="mt-8 mb-0 grid list-none grid-cols-3 gap-3 border-t border-line p-0 pt-6 sm:flex sm:flex-wrap sm:gap-8">
            <Stat value={stats && `${stats.verifiedSellers.toLocaleString('en-US')}+`} label="Verified sellers" />
            <Stat value={stats && `${stats.dailyLiveAuctions.toLocaleString('en-US')}+`} label="Daily live auctions" />
            <Stat value={stats && `${stats.escrowProtectedPercent}%`} label="Escrow protected" />
          </ul>
        </div>

        {/* Người dùng bật giảm chuyển động: hiện thẻ đấu giá tĩnh thay cho video */}
        {reducedMotion ? <HeroStage /> : <HeroVideo />}
      </div>
    </section>
  )
}

function Stat({ value, label }) {
  return (
    <li className="flex flex-col gap-0.5 text-xs text-muted sm:text-[13px]">
      {value ? (
        <strong className="text-lg font-bold text-ink sm:text-[22px]">{value}</strong>
      ) : (
        <span className="skeleton h-7 w-[72px]" />
      )}
      <span>{label}</span>
    </li>
  )
}

// Phương án không có video: thẻ đấu giá nổi bật + vài sản phẩm nổi bên cạnh
function HeroStage() {
  const [floatingProducts, setFloatingProducts] = useState([])

  useEffect(() => {
    landingApi
      .getFeaturedProducts({ limit: 3 })
      .then(({ items }) => setFloatingProducts(items))
      .catch(() => setFloatingProducts([]))
  }, [])

  return (
    <div className="relative mx-auto w-full max-w-[620px] overflow-hidden rounded border border-brand-line bg-brand-tint p-4 sm:h-[480px] sm:p-0">
      <svg
        className="pointer-events-none absolute inset-0 size-full max-sm:hidden"
        viewBox="0 0 600 460"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d={STAGE_PATH}
          pathLength="1000"
          fill="none"
          stroke="var(--color-brand-line)"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={STAGE_PATH}
          pathLength="1000"
          fill="none"
          stroke="var(--color-brand)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray="90 910"
          vectorEffect="non-scaling-stroke"
          className="animate-path-pulse"
        />
      </svg>

      {floatingProducts.map((product, index) => (
        <FloatingProduct key={product.id} product={product} index={index} />
      ))}

      <SpotlightAuction />
    </div>
  )
}

// Vị trí và nhịp trôi lệch nhau của 3 sản phẩm nổi
const CHIP_POSITIONS = [
  'top-14 right-7',
  'top-[196px] right-2 [animation-delay:-2s]',
  'top-[336px] right-7 [animation-delay:-4s]',
]

function FloatingProduct({ product, index }) {
  return (
    <Link
      to={ROUTES.product(product.slug)}
      className={cn(
        'absolute z-[1] flex w-60 animate-float items-center gap-2.5 rounded border border-line bg-surface p-2 transition-colors duration-200 hover:border-action max-sm:hidden',
        CHIP_POSITIONS[index],
      )}
    >
      <img
        src={product.imageUrl}
        alt=""
        width="56"
        height="56"
        loading="lazy"
        className="size-14 shrink-0 rounded object-cover"
      />
      <span className="flex min-w-0 flex-col">
        <span className="line-clamp-2 text-xs leading-[1.35]">{product.name}</span>
        <span className="mt-0.5 text-sm font-semibold text-price">{formatVND(product.price)}</span>
        <span className="text-[11px] text-muted">{formatCompact(product.soldCount)} sold</span>
      </span>
    </Link>
  )
}

const SPOTLIGHT_BOX =
  'relative z-[2] mx-auto flex w-full max-w-[360px] flex-col rounded border border-line bg-surface sm:absolute sm:top-8 sm:left-7 sm:mx-0 sm:w-[304px] sm:max-w-none'
const CORNER_BADGE =
  'absolute top-2.5 inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-bold text-white'

function SpotlightAuction() {
  const [auction, setAuction] = useState(null)
  const [error, setError] = useState(null)
  const [lastBid, setLastBid] = useState(null)
  const { placeBid } = useShopActions()
  const remaining = useCountdown(auction?.endTime)
  const ended = auction && remaining === 0

  const load = useCallback(() => {
    landingApi
      .getSpotlightAuction()
      .then((data) => {
        setError(null)
        setAuction({ ...data, extensionCount: 0 })
      })
      .catch((e) => setError(e.message))
  }, [])

  useEffect(load, [load])

  // Phiên nổi bật hết giờ thì chuyển sang phiên live tiếp theo
  useEffect(() => {
    if (!ended) return undefined
    const timer = setTimeout(load, 2500)
    return () => clearTimeout(timer)
  }, [ended, load])

  // Giả lập người khác đặt giá để demo. Khi có BE, thay bằng sự kiện Socket.IO `bidPlaced`
  // ({ sessionId, newPrice, bidderMaskedName, bidTime }) theo API doc §7.1. Khi đó giờ kết thúc
  // sau gia hạn chống bắn tỉa do server gửi về, FE không tự tính.
  useEffect(() => {
    if (!auction || ended) return undefined
    const timer = setInterval(() => {
      const extend =
        secondsUntil(auction.endTime) <= ANTI_SNIPING_WINDOW_SECONDS &&
        auction.extensionCount < ANTI_SNIPING_MAX_EXTENSIONS
      const bid = {
        // BR-05.2: giá mới >= giá hiện tại + bước giá
        newPrice: auction.currentPrice + auction.bidStep * (1 + Math.floor(Math.random() * 2)),
        bidderMaskedName: MASKED_BIDDERS[Math.floor(Math.random() * MASKED_BIDDERS.length)],
        bidTime: new Date().toISOString(),
        extended: extend,
      }
      setAuction((current) => ({
        ...current,
        currentPrice: bid.newPrice,
        minNextBid: bid.newPrice + current.bidStep,
        bidCount: current.bidCount + 1,
        highestBidderMasked: bid.bidderMaskedName,
        ...(extend && {
          endTime: new Date(Date.parse(current.endTime) + ANTI_SNIPING_EXTENSION_SECONDS * 1000).toISOString(),
          extensionCount: current.extensionCount + 1,
        }),
      }))
      setLastBid(bid)
    }, SIMULATED_BID_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [auction, ended])

  useEffect(() => {
    if (!lastBid) return undefined
    const timer = setTimeout(() => setLastBid(null), BID_TOAST_MS)
    return () => clearTimeout(timer)
  }, [lastBid])

  if (error) {
    return (
      <div
        className={cn(SPOTLIGHT_BOX, 'h-[416px] items-center justify-center gap-3 p-6 text-center text-muted')}
        role="alert"
      >
        <p className="m-0">{error}</p>
        <button type="button" className="btn btn-secondary btn-sm" onClick={load}>
          Retry
        </button>
      </div>
    )
  }

  if (!auction) {
    return (
      <div className={SPOTLIGHT_BOX} aria-busy="true" aria-label="Loading auction">
        <div className="skeleton h-[196px] rounded-none" />
        <div className="flex flex-col gap-2 p-3">
          <div className="skeleton h-4 w-[90%]" />
          <div className="skeleton h-4 w-[60%]" />
          <div className="skeleton mt-2 h-7 w-[70%]" />
          <div className="skeleton h-10" />
        </div>
      </div>
    )
  }

  const closingSoon = remaining > 0 && remaining <= 300
  const trust = TRUST_LEVELS[auction.seller.trustLevel]

  return (
    <article className={SPOTLIGHT_BOX} aria-labelledby="spotlight-title">
      <div className="relative border-b border-line">
        <img
          src={auction.product.imageUrl}
          alt={auction.product.name}
          width="320"
          height="320"
          className="h-[196px] w-full bg-white object-contain"
        />
        <span className={cn(CORNER_BADGE, 'left-2.5 bg-ink')}>
          <span className="live-dot" />
          {ended ? 'ENDED' : 'LIVE'}
        </span>
        {closingSoon && <span className={cn(CORNER_BADGE, 'right-2.5 bg-danger')}>Closing soon</span>}
      </div>

      <div className="flex flex-col gap-2 p-3">
        <p className="m-0 flex items-center gap-1.5 text-xs text-muted">
          {auction.seller.shopName}
          {trust && (
            <span className={cn('rounded px-1.5 py-px text-[11px] font-semibold', trust.badgeClass)}>{trust.label}</span>
          )}
        </p>
        <h2 id="spotlight-title" className="m-0 line-clamp-2 text-sm leading-[1.4] font-semibold">
          {auction.product.name}
        </h2>

        <div className="flex items-end justify-between gap-2">
          <div>
            <span className="block text-[11px] text-muted">Current bid</span>
            <strong
              key={auction.currentPrice}
              className="block animate-price-flash text-xl font-bold text-price tabular-nums"
            >
              {formatVND(auction.currentPrice)}
            </strong>
          </div>
          <div className="text-right" aria-live="off">
            <span className="block text-[11px] text-muted">Ends in</span>
            <CountdownChip endTime={auction.endTime} size="lg" />
          </div>
        </div>

        <p className="m-0 text-xs text-muted">
          {auction.bidCount} bids · {auction.bidderCount} bidders · Min next bid {formatVND(auction.minNextBid)}
        </p>

        <button type="button" className="btn btn-primary w-full" disabled={ended} onClick={() => placeBid(auction)}>
          {ended ? 'Auction ended' : 'Place bid'}
        </button>
      </div>

      {/* Thông báo có người vừa đặt giá */}
      <div
        className={cn(
          'pointer-events-none absolute top-11 left-1/2 z-[3] w-max max-w-[calc(100%-16px)] -translate-x-1/2 rounded border border-green-200 bg-green-50 px-2.5 py-1.5 text-xs text-green-900 transition-all duration-200',
          lastBid ? 'translate-y-0 opacity-100' : '-translate-y-1.5 opacity-0',
        )}
        role="status"
        aria-live="polite"
      >
        {lastBid && (
          <>
            <strong>{lastBid.bidderMaskedName}</strong> placed a bid of{' '}
            <strong className="text-success">{formatVND(lastBid.newPrice)}</strong>
            {lastBid.extended && <> · extended +{ANTI_SNIPING_EXTENSION_SECONDS}s</>}
          </>
        )}
      </div>
    </article>
  )
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path
        d="M12 2l2.4 2.1 3.2-.4.9 3.1 2.8 1.6-1.2 3 1.2 3-2.8 1.6-.9 3.1-3.2-.4L12 22l-2.4-2.1-3.2.4-.9-3.1-2.8-1.6 1.2-3-1.2-3 2.8-1.6.9-3.1 3.2.4z"
        fill="currentColor"
      />
      <path
        d="M8.5 12.2l2.3 2.3 4.7-4.8"
        fill="none"
        stroke="#fff"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
