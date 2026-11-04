import { useState } from 'react'
import Icon from '@/components/common/Icon'
import { formatOrderDate } from '@/constants/orders'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import { carrierShortName, type ShipmentInfo } from '@/utils/shipment'

interface ShipmentCardProps {
  shipment: ShipmentInfo
  /** Giờ bàn giao (createdAt của dòng lịch sử SHIPPED) */
  shippedAt?: string
  /** Hiện ghi chú của seller (chỉ trang Seller; người mua không cần) */
  showNote?: boolean
  className?: string
}

/**
 * Ô "Shipping": đơn vị vận chuyển + mã vận đơn (có nút Copy) + giờ bàn giao.
 * Dùng chung cho /seller/orders/:id (FE-FAST-03) và /account/orders/:id (bước 6 demo).
 */
export default function ShipmentCard({ shipment, shippedAt, showNote = false, className }: ShipmentCardProps) {
  const { showToast } = useToast()
  const { carrierName, trackingCode, note } = shipment
  const [copied, setCopied] = useState(false)

  const copyTracking = async () => {
    if (!trackingCode) return
    try {
      await navigator.clipboard.writeText(trackingCode)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
      showToast({ type: 'success', title: 'Tracking code copied', message: trackingCode })
    } catch {
      showToast({ type: 'error', title: 'Could not copy', message: 'Please select the code and copy it manually.' })
    }
  }

  return (
    <div className={cn('flex items-start gap-3', className)}>
      <span
        className="flex size-11 shrink-0 items-center justify-center rounded border border-line bg-canvas text-[11px] font-bold tracking-tight text-action"
        aria-hidden="true"
      >
        {carrierName ? carrierShortName(carrierName) : <Icon name="local_shipping" className="text-[20px]" />}
      </span>
      <div className="flex min-w-0 flex-col gap-0.5 text-sm">
        <p className="m-0 font-semibold text-ink">{carrierName ?? 'Carrier not specified'}</p>
        {trackingCode && (
          <div className="m-0 flex flex-wrap items-center gap-2 text-muted">
            <span>
              Tracking # <span className="font-mono font-medium text-ink tabular-nums">{trackingCode}</span>
            </span>
            <button
              type="button"
              onClick={copyTracking}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition-colors',
                copied
                  ? 'border-success/40 bg-success/10 text-success'
                  : 'border-line bg-canvas text-ink hover:border-action hover:text-action',
              )}
            >
              {copied ? (
                <>
                  <Icon name="check" className="text-[13px]" />
                  Copied
                </>
              ) : (
                'Copy'
              )}
            </button>
          </div>
        )}
        {shippedAt && <p className="m-0 text-xs text-muted tabular-nums">Shipped on {formatOrderDate(shippedAt)}</p>}
        {showNote && note && <p className="m-0 mt-1 text-[13px] text-muted">Note: {note}</p>}
      </div>
    </div>
  )
}
