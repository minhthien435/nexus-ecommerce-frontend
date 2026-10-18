import { useState } from 'react'
import Icon from '@/components/common/Icon'
import { cn } from '@/lib/utils'

// Các bước theo business rules: giữ hàng 15 phút khi đặt (BR-03.2), đánh giá trong 14 ngày (BR-02.3),
// giá thầu tối thiểu và không rút lại (BR-05.2), chống bắn tỉa (BR-05.3), thanh toán trong 48 giờ (BR-05.4).
// Mỗi bước: [icon, tiêu đề, mô tả]
type Step = [icon: string, title: string, text: string]
type FlowKey = 'buy' | 'bid'

const FLOWS: Record<FlowKey, { label: string; steps: Step[] }> = {
  buy: {
    label: 'Buy now',
    steps: [
      ['search', 'Find a product', 'Search or browse 8 categories.'],
      ['add_shopping_cart', 'Add to cart', 'See real stock and price before you buy.'],
      ['credit_card', 'Pay within 15 minutes', 'Your items are held while you pay.'],
      ['star', 'Receive & rate', 'Track the parcel, then rate the seller within 14 days.'],
    ],
  },
  bid: {
    label: 'Bid in auctions',
    steps: [
      ['event', 'Pick an auction', 'Preview scheduled auctions and get notified when they go live.'],
      ['gavel', 'Place your bid', 'At least the current price plus the bid step. Bids cannot be withdrawn.'],
      ['emoji_events', 'Win fairly', 'A bid in the last 30 seconds adds 60 seconds to the clock.'],
      ['payments', 'Pay within 48 hours', 'Late payment costs 30 reputation points.'],
    ],
  },
}

export default function HowItWorks() {
  const [flow, setFlow] = useState<FlowKey>('buy')

  return (
    <section id="how-it-works" className="scroll-mt-[88px] bg-surface py-12" aria-labelledby="how-title">
      <div className="page-container">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="how-title" className="m-0 text-[28px] font-bold sm:text-[32px]">
            How it works
          </h2>
          <div className="inline-flex rounded border border-line bg-surface p-1" role="tablist" aria-label="Choose a flow">
            {(Object.entries(FLOWS) as [FlowKey, (typeof FLOWS)[FlowKey]][]).map(([key, item]) => (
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
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <ol className="relative mt-8 mb-0 grid list-none gap-6 p-0 sm:grid-cols-2 md:grid-cols-4" role="tabpanel">
          {/* Đường nối nét đứt giữa các bước (chỉ hiện khi 4 bước nằm trên 1 hàng) */}
          <span className="absolute top-7 right-[12%] left-[12%] border-t-2 border-dashed border-brand-line max-md:hidden" />
          {FLOWS[flow].steps.map(([icon, title, text], i) => (
            <li key={title} className="relative text-center">
              <Icon
                name={icon}
                className={cn(
                  'mx-auto grid size-14 place-items-center rounded-full',
                  i === 0 ? 'bg-brand text-white' : 'border-2 border-brand bg-surface text-action',
                )}
              />
              <b className="mt-3 block text-brand">Step {i + 1}</b>
              <h3 className="m-0 text-[15px] font-semibold">{title}</h3>
              <p className="mx-auto mt-1 mb-0 max-w-[240px] text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
