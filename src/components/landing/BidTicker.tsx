import { useTranslation } from 'react-i18next'
import { landingApi } from '@/api'
import Marquee from '@/components/common/Marquee'
import { useAsync } from '@/hooks/useAsync'
import { formatVND } from '@/utils/format'

// Dải chạy các phiên đấu giá đang diễn ra: ai đang dẫn đầu, giá bao nhiêu.
// Dữ liệu lấy từ landingApi.getAuctions; khi có BE sẽ cập nhật theo sự kiện Socket.IO bidPlaced.
export default function BidTicker() {
  const { t } = useTranslation('landing')
  const { data } = useAsync(() => landingApi.getAuctions({ status: 'LIVE', limit: 10 }), [])
  const auctions = data?.items ?? []
  if (auctions.length === 0) return null

  return (
    <Marquee
      label={t('ticker.label')}
      duration={45}
      className="bg-ink py-2.5 text-[13px] text-white"
      buttonClassName="bg-ink text-white"
    >
      {auctions.map((auction) => (
        <span key={auction.id} className="inline-flex items-center gap-2 px-6 whitespace-nowrap">
          <span className="live-dot" />
          <b>{auction.highestBidderMasked}</b> {t('ticker.leadsAt')}
          <b className="text-amber">{formatVND(auction.currentPrice)}</b>
          {t('ticker.on')} {auction.product.name}
        </span>
      ))}
    </Marquee>
  )
}
