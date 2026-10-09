import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { landingApi } from '@/api'
import { ROUTES } from '@/constants/routes'
import { useCountdown } from '@/hooks/useCountdown'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import CountdownChip from '@/components/auction/CountdownChip'
import { formatCompact, formatVND } from '@/utils/format'
import HeroVideo from './HeroVideo'
import './HeroSection.css'

const SIMULATED_BID_INTERVAL_MS = 9000
const BID_TOAST_MS = 3500
// Đường sáng cam chạy vòng quanh các sản phẩm trên stage
const STAGE_PATH = 'M70 70 C 220 10, 380 10, 520 60 S 600 300, 500 400 S 200 470, 90 390 S -10 150, 70 70'
const MASKED_BIDDERS = ['N***h', 'T***n', 'H***g', 'L***n', 'P***c', 'M***i', 'Q***g']

const TRUST_LABEL = {
  VERIFIED_ELITE: 'Verified Elite',
  TRUSTED: 'Trusted',
  STANDARD: 'Standard',
  UNTRUSTED: 'Untrusted',
}

export default function HeroSection() {
  const [stats, setStats] = useState(null)
  const reducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    landingApi.getPlatformStats().then(setStats).catch(() => setStats(null))
  }, [])

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="container hero__inner">
        <div className="hero__copy">
          <span className="hero__eyebrow">
            <CheckIcon />
            Vietnam&apos;s verified marketplace &amp; live auctions
          </span>
          <h1 id="hero-title" className="hero__title">
            <span className="hero__title-line">Shop smart.</span>
            <span className="hero__title-line hero__title-accent">Bid at the right price.</span>
          </h1>
          <p className="hero__lead">
            Buy from trusted sellers or join live auctions with transparent bidding, escrow-protected payments and
            fast nationwide delivery.
          </p>
          <div className="hero__actions">
            <a href="#products" className="btn btn-primary hero__cta">
              Explore Products
            </a>
            <a href="#auctions" className="btn btn-secondary hero__cta">
              <span className="live-dot" />
              Live Auctions
            </a>
          </div>
          <ul className="hero__stats">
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
    <div className="hero__stage">
      <svg className="hero__path" viewBox="0 0 600 460" preserveAspectRatio="none" aria-hidden="true">
        <path d={STAGE_PATH} pathLength="1000" />
        <path className="hero__path-pulse" d={STAGE_PATH} pathLength="1000" />
      </svg>

      {floatingProducts.map((product, index) => (
        <FloatingProduct key={product.id} product={product} index={index} />
      ))}

      <SpotlightAuction />
    </div>
  )
}

function Stat({ value, label }) {
  return (
    <li className="hero__stat">
      {value ? <strong>{value}</strong> : <span className="skeleton hero__stat-skeleton" />}
      <span>{label}</span>
    </li>
  )
}

function FloatingProduct({ product, index }) {
  return (
    <Link to={ROUTES.product(product.slug)} className={`hero-chip hero-chip--${index + 1}`}>
      <img src={product.imageUrl} alt="" width="56" height="56" loading="lazy" />
      <span className="hero-chip__body">
        <span className="hero-chip__name">{product.name}</span>
        <span className="hero-chip__price">{formatVND(product.price)}</span>
        <span className="hero-chip__meta">{formatCompact(product.soldCount)} sold</span>
      </span>
    </Link>
  )
}

function SpotlightAuction() {
  const [auction, setAuction] = useState(null)
  const [error, setError] = useState(null)
  const [lastBid, setLastBid] = useState(null)
  const remaining = useCountdown(auction?.endTime)
  const ended = auction && remaining === 0

  const load = useCallback(() => {
    landingApi
      .getSpotlightAuction()
      .then((data) => {
        setError(null)
        setAuction(data)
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
  // ({ sessionId, newPrice, bidderMaskedName, bidTime }) theo API doc §7.1.
  useEffect(() => {
    if (!auction || ended) return undefined
    const timer = setInterval(() => {
      const bid = {
        newPrice: auction.currentPrice + auction.bidStep * (1 + Math.floor(Math.random() * 2)),
        bidderMaskedName: MASKED_BIDDERS[Math.floor(Math.random() * MASKED_BIDDERS.length)],
        bidTime: new Date().toISOString(),
      }
      setAuction((current) => ({
        ...current,
        currentPrice: bid.newPrice,
        minNextBid: bid.newPrice + current.bidStep,
        bidCount: current.bidCount + 1,
        highestBidderMasked: bid.bidderMaskedName,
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
      <div className="spotlight spotlight--state" role="alert">
        <p>{error}</p>
        <button type="button" className="btn btn-secondary btn-sm" onClick={load}>
          Retry
        </button>
      </div>
    )
  }

  if (!auction) {
    return (
      <div className="spotlight" aria-busy="true" aria-label="Loading auction">
        <div className="skeleton spotlight__image" />
        <div className="spotlight__body">
          <div className="skeleton" style={{ height: 16, width: '90%' }} />
          <div className="skeleton" style={{ height: 16, width: '60%' }} />
          <div className="skeleton" style={{ height: 28, width: '70%', marginTop: 8 }} />
          <div className="skeleton" style={{ height: 40 }} />
        </div>
      </div>
    )
  }

  const closingSoon = remaining > 0 && remaining <= 300

  return (
    <article className="spotlight" aria-labelledby="spotlight-title">
      <div className="spotlight__media">
        <img src={auction.product.imageUrl} alt={auction.product.name} width="320" height="320" />
        <span className="spotlight__badge">
          <span className="live-dot" />
          {ended ? 'ENDED' : 'LIVE'}
        </span>
        {closingSoon && <span className="spotlight__closing">Closing soon</span>}
      </div>

      <div className="spotlight__body">
        <p className="spotlight__seller">
          {auction.seller.shopName}
          <span className="spotlight__trust">{TRUST_LABEL[auction.seller.trustLevel]}</span>
        </p>
        <h2 id="spotlight-title" className="spotlight__title">
          {auction.product.name}
        </h2>

        <div className="spotlight__row">
          <div>
            <span className="spotlight__label">Current bid</span>
            <strong className="spotlight__price" key={auction.currentPrice}>
              {formatVND(auction.currentPrice)}
            </strong>
          </div>
          <div className="spotlight__timer" aria-live="off">
            <span className="spotlight__label">Ends in</span>
            <CountdownChip endTime={auction.endTime} className="spotlight__countdown" />
          </div>
        </div>

        <p className="spotlight__meta">
          {auction.bidCount} bids · {auction.bidderCount} bidders · Min next bid {formatVND(auction.minNextBid)}
        </p>

        <Link
          to={ROUTES.auction(auction.id)}
          className={`btn btn-primary spotlight__cta${ended ? ' is-disabled' : ''}`}
          aria-disabled={ended}
          onClick={(e) => ended && e.preventDefault()}
        >
          {ended ? 'Auction ended' : 'Place bid'}
        </Link>
      </div>

      <div className={`bid-toast${lastBid ? ' is-visible' : ''}`} role="status" aria-live="polite">
        {lastBid && (
          <>
            <strong>{lastBid.bidderMaskedName}</strong> placed a bid of{' '}
            <strong className="bid-toast__price">{formatVND(lastBid.newPrice)}</strong>
          </>
        )}
      </div>
    </article>
  )
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path d="M12 2l2.4 2.1 3.2-.4.9 3.1 2.8 1.6-1.2 3 1.2 3-2.8 1.6-.9 3.1-3.2-.4L12 22l-2.4-2.1-3.2.4-.9-3.1-2.8-1.6 1.2-3-1.2-3 2.8-1.6.9-3.1 3.2.4z" fill="currentColor" />
      <path d="M8.5 12.2l2.3 2.3 4.7-4.8" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
