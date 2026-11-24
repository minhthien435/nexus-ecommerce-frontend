import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import Icon from '@/components/common/Icon'
import { cn } from '@/lib/utils'

// Các bước theo business rules: giữ hàng 15 phút khi đặt (BR-03.2), đánh giá trong 14 ngày (BR-02.3),
// giá thầu tối thiểu và không rút lại (BR-05.2), chống bắn tỉa (BR-05.3), thanh toán trong 48 giờ (BR-05.4).
// Mỗi bước: [icon, tiêu đề, mô tả]
type FlowKey = 'buy' | 'bid'

// Chữ nằm trong landing.json: how.<luồng>.<bước>.title / .text
const FLOWS = {
  buy: [
    ['search', 'how.buy.find.title', 'how.buy.find.text'],
    ['add_shopping_cart', 'how.buy.cart.title', 'how.buy.cart.text'],
    ['credit_card', 'how.buy.pay.title', 'how.buy.pay.text'],
    ['star', 'how.buy.rate.title', 'how.buy.rate.text'],
  ],
  bid: [
    ['event', 'how.bid.pick.title', 'how.bid.pick.text'],
    ['gavel', 'how.bid.place.title', 'how.bid.place.text'],
    ['emoji_events', 'how.bid.win.title', 'how.bid.win.text'],
    ['payments', 'how.bid.pay.title', 'how.bid.pay.text'],
  ],
} as const

export default function HowItWorks() {
  const { t } = useTranslation('landing')
  const [flow, setFlow] = useState<FlowKey>('buy')

  return (
    <section id="how-it-works" className="scroll-mt-[88px] bg-surface py-12" aria-labelledby="how-title">
      <div className="page-container">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="how-title" className="m-0 text-[28px] font-bold sm:text-[32px]">
            {t('how.title')}
          </h2>
          <div className="inline-flex rounded border border-line bg-surface p-1" role="tablist" aria-label={t('how.chooseFlow')}>
            {(Object.keys(FLOWS) as FlowKey[]).map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={flow === key}
                onClick={() => setFlow(key)}
                className={cn(
                  'rounded border-0 px-4 py-1.5 font-semibold transition-colors duration-200',
                  flow === key ? 'bg-action text-white' : 'bg-transparent text-muted hover:text-action',
                )}
              >
                {t(`how.${key}.label`)}
              </button>
            ))}
          </div>
        </div>

        <ol className="relative mt-8 mb-0 grid list-none gap-6 p-0 sm:grid-cols-2 md:grid-cols-4" role="tabpanel">
          {/* Đường nối nét đứt giữa các bước (chỉ hiện khi 4 bước nằm trên 1 hàng) */}
          <span className="absolute top-7 right-[12%] left-[12%] border-t-2 border-dashed border-brand-line max-md:hidden" />
          {FLOWS[flow].map(([icon, title, text], i) => (
            <li key={title} className="relative text-center">
              <Icon
                name={icon}
                className={cn(
                  'mx-auto grid size-14 place-items-center rounded-full',
                  i === 0 ? 'bg-brand text-white' : 'border-2 border-brand bg-surface text-action',
                )}
              />
              <b className="mt-3 block text-brand">{t('how.step', { n: i + 1 })}</b>
              <h3 className="m-0 text-[15px] font-semibold">{t(title)}</h3>
              <p className="mx-auto mt-1 mb-0 max-w-[240px] text-muted">{t(text)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
