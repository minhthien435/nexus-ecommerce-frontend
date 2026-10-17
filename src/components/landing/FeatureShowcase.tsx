import type { ReactNode } from 'react'
import Icon from '@/components/common/Icon'
import { TRUST_LEVELS } from '@/constants/business'
import { cn } from '@/lib/utils'
import { formatVND } from '@/utils/format'
import type { TrustLevelKey } from '@/types'

// Phần "Why Nexus": 3 tính năng chính dạng hàng xen kẽ hình / chữ + 3 tính năng phụ.
// Hình minh hoạ là giao diện thật của Nexus (thẻ đấu giá, lưới sản phẩm, uy tín), nội dung theo business rules.

interface FeatureRowProps {
  id?: string
  icon: string
  title: string
  text: string
  points: string[]
  visual: ReactNode
  /** Đảo hình sang bên phải */
  reverse?: boolean
}

function FeatureRow({ id, icon, title, text, points, visual, reverse }: FeatureRowProps) {
  return (
    <div id={id} className="grid scroll-mt-[88px] items-center gap-8 md:grid-cols-2 md:gap-12">
      <div className={cn(reverse && 'md:order-2')}>{visual}</div>
      <div>
        <Icon name={icon} className="grid size-12 place-items-center rounded-full bg-brand text-white" />
        <h3 className="mt-4 mb-0 text-[26px] leading-tight font-bold">{title}</h3>
        <p className="mt-2 mb-0 text-base text-muted">{text}</p>
        <ul className="mt-4 mb-0 flex list-none flex-col gap-2 p-0 text-[15px]">
          {points.map((point) => (
            <li key={point} className="flex items-start gap-2">
              <Icon name="check_circle" className="mt-0.5 text-[18px] text-success" />
              {point}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

const VISUAL_FRAME = 'rounded border border-line bg-brand-tint p-6'

// Minh hoạ: thẻ đấu giá đang chạy, có lượt đặt giá gia hạn chống bắn tỉa (BR-05.3)
function AuctionVisual() {
  const bids: [name: string, amount: number][] = [
    ['T***n', 14_200_000],
    ['H***g', 14_100_000],
  ]
  return (
    <div className={VISUAL_FRAME} aria-hidden="true">
      <div className="mx-auto max-w-[340px] rounded border border-line bg-surface">
        <div className="relative">
          <img src="/mock-images/seiko-6139-pogue.jpg" alt="" className="h-44 w-full bg-white object-contain" />
          <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded bg-danger px-2 py-0.5 text-[11px] font-bold text-white">
            <span className="size-1.5 rounded-full bg-white" />
            LIVE
          </span>
          <span className="absolute top-2 right-2 rounded bg-amber px-2 py-0.5 text-xs font-bold text-amber-ink tabular-nums">
            00:00:28
          </span>
        </div>
        <div className="flex flex-col gap-1.5 border-t border-line p-3 text-xs">
          <p className="m-0 text-[13px] font-semibold">Vintage Seiko 6139 &apos;Pogue&apos; 1974</p>
          <div className="flex items-baseline justify-between">
            <span className="text-muted">Current bid</span>
            <b className="text-base text-price">{formatVND(14_300_000)}</b>
          </div>
          <div className="rounded bg-green-50 px-2 py-1 text-green-800">
            N***h bid {formatVND(14_300_000)} · <b>extended +60s</b>
          </div>
          {bids.map(([name, amount]) => (
            <div key={name} className="flex justify-between text-muted">
              <span>{name}</span>
              <span>{formatVND(amount)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// Minh hoạ: lưới sản phẩm thật
const SHOWCASE_PRODUCTS: [image: string, price: number][] = [
  ['bat-trang-tea-set', 890_000],
  ['leica-m6', 34_500_000],
  ['ao-dai-silk', 1_450_000],
  ['robusta-buon-ma-thuot', 295_000],
  ['sony-wh1000xm5-silver', 5_890_000],
  ['tram-huong-bracelet', 2_200_000],
]
function MarketplaceVisual() {
  return (
    <div className="grid grid-cols-3 gap-2 rounded border border-line bg-canvas p-4" aria-hidden="true">
      {SHOWCASE_PRODUCTS.map(([image, price]) => (
        <div key={image} className="overflow-hidden rounded border border-line bg-surface">
          <img src={`/mock-images/${image}.jpg`} alt="" loading="lazy" className="aspect-square w-full object-cover" />
          <p className="m-0 p-2 text-xs font-semibold text-price">{formatVND(price)}</p>
        </div>
      ))}
    </div>
  )
}

// Minh hoạ: thẻ uy tín người dùng với 5 cấp (BR-02) và thanh toán giữ hộ
function TrustVisual() {
  const levels: TrustLevelKey[] = ['UNTRUSTED', 'RESTRICTED', 'STANDARD', 'TRUSTED', 'VIP']
  return (
    <div className={VISUAL_FRAME} aria-hidden="true">
      <div className="mx-auto flex max-w-[380px] flex-col gap-3 rounded border border-line bg-surface p-5">
        <div className="flex items-center gap-3">
          <img src="/mock-images/avatar-minh.jpg" alt="" className="size-10 rounded-full object-cover" />
          <div>
            <b>Nguyễn Minh</b>
            <p className="m-0 text-xs text-muted">Reputation 72 / 100</p>
          </div>
          <span className={cn('ml-auto rounded px-2 py-0.5 text-xs font-semibold', TRUST_LEVELS.STANDARD.badgeClass)}>
            {TRUST_LEVELS.STANDARD.label}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-line">
          <div className="h-full w-[72%] bg-brand" />
        </div>
        <div className="grid grid-cols-5 gap-1 text-center text-[10px] font-semibold">
          {levels.map((key) => (
            <span key={key} className={cn('rounded py-1', TRUST_LEVELS[key].badgeClass)}>
              {TRUST_LEVELS[key].label}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-2 rounded border border-line p-2 text-xs">
          <Icon name="lock" className="text-[18px] text-success" />
          Payment held in escrow until delivery
        </div>
      </div>
    </div>
  )
}

const MORE_FEATURES = [
  ['local_shipping', 'Nationwide delivery', 'GHN and GHTK pick up from sellers and track every parcel.'],
  ['support_agent', 'Support that answers', 'Disputes, refunds and shipment issues handled by our team.'],
  ['notifications_active', 'Never miss a moment', 'Get notified when you are outbid, win, or your order ships.'],
]

export default function FeatureShowcase() {
  return (
    <>
      <section id="features" className="scroll-mt-[88px] bg-surface py-12" aria-labelledby="features-title">
        <div className="page-container flex flex-col gap-14">
          <header className="text-center">
            <p className="m-0 text-xs font-semibold tracking-wide text-action uppercase">Why Nexus</p>
            <h2 id="features-title" className="mt-1 mb-0 text-[28px] font-bold sm:text-[32px]">
              Everything you need to buy, sell and bid safely
            </h2>
          </header>

          <FeatureRow
            icon="gavel"
            title="Live auctions, in real time"
            text="Watch every bid as it happens. A bid in the last 30 seconds adds 60 seconds, so nobody wins by sniping."
            points={['Minimum next bid shown clearly', 'Instant outbid notifications', '48 hours to pay after you win']}
            visual={<AuctionVisual />}
          />
          <FeatureRow
            icon="storefront"
            title="A marketplace you can trust"
            text="From Bát Tràng ceramics to vintage watches, every seller is verified and rated by real buyers after each order."
            points={['Seller reputation on every listing', 'Real stock, no overselling', 'Free shipping on thousands of items']}
            visual={<MarketplaceVisual />}
            reverse
          />
          <FeatureRow
            id="trust"
            icon="verified_user"
            title="Safe payments, fair reputation"
            text="Pay by card or COD. Money is released to the seller only after you receive the order. Good trades raise your reputation and unlock bigger auctions."
            points={['Full refund before shipping', '5 trust levels from Untrusted to VIP', 'No card numbers stored']}
            visual={<TrustVisual />}
          />
        </div>
      </section>

      <section aria-label="More features" className="page-container grid gap-2 py-10 md:grid-cols-3">
        {MORE_FEATURES.map(([icon, title, text]) => (
          <div key={title} className="rounded border border-line bg-surface p-5">
            <Icon name={icon} className="text-action" />
            <h3 className="mt-2 mb-0 text-[15px] font-semibold">{title}</h3>
            <p className="mt-1 mb-0 text-muted">{text}</p>
          </div>
        ))}
      </section>
    </>
  )
}
