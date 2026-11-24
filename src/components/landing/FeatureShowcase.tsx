import { useTranslation } from 'react-i18next'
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
  const { t } = useTranslation('landing')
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
            {t('features.visual.live')}
          </span>
          <span className="absolute top-2 right-2 rounded bg-amber px-2 py-0.5 text-xs font-bold text-amber-ink tabular-nums">
            00:00:28
          </span>
        </div>
        <div className="flex flex-col gap-1.5 border-t border-line p-3 text-xs">
          <p className="m-0 text-[13px] font-semibold">Vintage Seiko 6139 &apos;Pogue&apos; 1974</p>
          <div className="flex items-baseline justify-between">
            <span className="text-muted">{t('features.visual.currentBid')}</span>
            <b className="text-base text-price">{formatVND(14_300_000)}</b>
          </div>
          <div className="rounded bg-green-50 px-2 py-1 text-green-800">
            N***h {t('features.visual.bid')} {formatVND(14_300_000)} · <b>{t('features.visual.extended')}</b>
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
  const { t } = useTranslation('landing')
  const levels: TrustLevelKey[] = ['UNTRUSTED', 'RESTRICTED', 'STANDARD', 'TRUSTED', 'VIP']
  return (
    <div className={VISUAL_FRAME} aria-hidden="true">
      <div className="mx-auto flex max-w-[380px] flex-col gap-3 rounded border border-line bg-surface p-5">
        <div className="flex items-center gap-3">
          <img src="/mock-images/avatar-minh.jpg" alt="" className="size-10 rounded-full object-cover" />
          <div>
            <b>Nguyễn Minh</b>
            <p className="m-0 text-xs text-muted">{t('features.visual.reputation', { score: 72 })}</p>
          </div>
          <span className={cn('ml-auto rounded px-2 py-0.5 text-xs font-semibold', TRUST_LEVELS.STANDARD.badgeClass)}>
            {t('trustLevels.STANDARD', { ns: 'common' })}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-line">
          <div className="h-full w-[72%] bg-brand" />
        </div>
        <div className="grid grid-cols-5 gap-1 text-center text-[10px] font-semibold">
          {levels.map((key) => (
            <span key={key} className={cn('rounded py-1', TRUST_LEVELS[key].badgeClass)}>
              {t(`trustLevels.${key}`, { ns: 'common' })}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-2 rounded border border-line p-2 text-xs">
          <Icon name="lock" className="text-[18px] text-success" />
          {t('features.visual.escrow')}
        </div>
      </div>
    </div>
  )
}

const MORE_FEATURES = [
  ['local_shipping', 'shipping'],
  ['support_agent', 'support'],
  ['notifications_active', 'notify'],
] as const

export default function FeatureShowcase() {
  const { t } = useTranslation('landing')
  return (
    <>
      <section id="features" className="scroll-mt-[88px] bg-surface py-12" aria-labelledby="features-title">
        <div className="page-container flex flex-col gap-14">
          <header className="text-center">
            <p className="m-0 text-xs font-semibold tracking-wide text-action uppercase">{t('features.eyebrow')}</p>
            <h2 id="features-title" className="mt-1 mb-0 text-[28px] font-bold sm:text-[32px]">
              {t('features.title')}
            </h2>
          </header>

          <FeatureRow
            icon="gavel"
            title={t('features.auction.title')}
            text={t('features.auction.text')}
            points={[t('features.auction.p1'), t('features.auction.p2'), t('features.auction.p3')]}
            visual={<AuctionVisual />}
          />
          <FeatureRow
            icon="storefront"
            title={t('features.market.title')}
            text={t('features.market.text')}
            points={[t('features.market.p1'), t('features.market.p2'), t('features.market.p3')]}
            visual={<MarketplaceVisual />}
            reverse
          />
          <FeatureRow
            id="trust"
            icon="verified_user"
            title={t('features.trust.title')}
            text={t('features.trust.text')}
            points={[t('features.trust.p1'), t('features.trust.p2'), t('features.trust.p3')]}
            visual={<TrustVisual />}
          />
        </div>
      </section>

      <section aria-label={t('features.moreLabel')} className="page-container grid gap-2 py-10 md:grid-cols-3">
        {MORE_FEATURES.map(([icon, key]) => (
          <div key={key} className="rounded border border-line bg-surface p-5">
            <Icon name={icon} className="text-action" />
            <h3 className="mt-2 mb-0 text-[15px] font-semibold">{t(`features.${key}.title`)}</h3>
            <p className="mt-1 mb-0 text-muted">{t(`features.${key}.text`)}</p>
          </div>
        ))}
      </section>
    </>
  )
}
