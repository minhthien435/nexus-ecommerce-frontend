import { useState, type FormEvent } from 'react'
import { sellerOrdersApi, toApiError } from '@/api'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { SELLER_CARRIER_OPTIONS } from '@/constants/orders'
import { useToast } from '@/hooks/useToast'
import type { SellerOrderStatusUpdate } from '@/types'

export interface ShipOrderTarget {
  id: string
  orderCode: string
  buyerName?: string | null
  totalAmount?: number
  currency?: string
}

export interface ShipOrderModalProps {
  order: ShipOrderTarget | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onShipped: (result: SellerOrderStatusUpdate) => void
}

interface ShipOrderFormProps {
  order: ShipOrderTarget
  onClose: () => void
  onShipped: (result: SellerOrderStatusUpdate) => void
}

function ShipOrderForm({ order, onClose, onShipped }: ShipOrderFormProps) {
  const { showToast } = useToast()
  const [carrierName, setCarrierName] = useState<string>(SELLER_CARRIER_OPTIONS[0].value)
  const [trackingCode, setTrackingCode] = useState(() => {
    const suffix = order.orderCode.replace(/[^A-Za-z0-9]/g, '').slice(-4) || '2026'
    return `GHN-NEXUS-${suffix}`
  })
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const trimmedTracking = trackingCode.trim()

    if (!trimmedTracking) {
      setError('Please enter a tracking code')
      return
    }

    if (trimmedTracking.length > 100) {
      setError('Tracking code must not exceed 100 characters')
      return
    }

    setError(null)
    setSubmitting(true)

    try {
      // Gửi 1 request PATCH /commerce/seller/orders/:id/ship gom đủ { carrierName, trackingCode, note }
      const result = await sellerOrdersApi.shipOrder(order.id, {
        carrierName: carrierName.trim() || SELLER_CARRIER_OPTIONS[0].value,
        trackingCode: trimmedTracking,
        note: note.trim() || undefined,
      })

      showToast({
        type: 'success',
        title: 'Order handed over to carrier',
        message: `Order #${order.orderCode} is now in transit via ${carrierName}. Tracking code: ${trimmedTracking}`,
      })

      // Dồn cập nhật trực tiếp vào đơn hàng ở component cha
      onShipped(result)
      onClose()
    } catch (err) {
      const apiErr = toApiError(err)
      setError(apiErr.message || 'Failed to update shipping status')
      showToast({
        type: 'error',
        title: 'Could not ship order',
        message: apiErr.message || 'Please check order status and try again.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleFillDemoCode = () => {
    const randomNum = Math.floor(100000 + Math.random() * 900000)
    setTrackingCode(`GHN-VN-${randomNum}`)
    setError(null)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-ink">
          <Icon name="local_shipping" className="text-action text-[22px]" />
          Hand Over to Carrier
        </DialogTitle>
        <DialogDescription>
          Ship order <span className="font-semibold text-ink font-mono">#{order.orderCode}</span>
          {order.buyerName ? ` to ${order.buyerName}` : ''}. Enter tracking information to notify the buyer.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4 py-1">
        {/* 1. Chọn đơn vị vận chuyển */}
        <div className="space-y-1.5">
          <label htmlFor="carrier-select" className="block text-xs font-semibold text-ink">
            Shipping Carrier <span className="text-rose-500">*</span>
          </label>
          <NativeSelect
            id="carrier-select"
            value={carrierName}
            onChange={(e) => setCarrierName(e.target.value)}
            disabled={submitting}
          >
            {SELLER_CARRIER_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </NativeSelect>
        </div>

        {/* 2. Nhập mã vận đơn */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="tracking-input" className="block text-xs font-semibold text-ink">
              Tracking Code (Mã vận đơn) <span className="text-rose-500">*</span>
            </label>
            <button
              type="button"
              onClick={handleFillDemoCode}
              disabled={submitting}
              className="text-[11px] font-medium text-action hover:underline disabled:opacity-50 cursor-pointer"
            >
              Generate sample code
            </button>
          </div>
          <Input
            id="tracking-input"
            type="text"
            value={trackingCode}
            onChange={(e) => {
              setTrackingCode(e.target.value)
              if (error) setError(null)
            }}
            placeholder="e.g. GHN-VN-987654321"
            disabled={submitting}
            className={error ? 'border-destructive focus-visible:ring-destructive/20 font-mono text-sm' : 'font-mono text-sm'}
            autoFocus
          />
          {error ? (
            <p className="m-0 text-xs text-destructive flex items-center gap-1">
              <Icon name="error" className="text-xs" />
              {error}
            </p>
          ) : (
            <p className="m-0 text-[11px] text-muted">
              The buyer will see this tracking code on their order detail page.
            </p>
          )}
        </div>

        {/* 3. Ghi chú vận chuyển (tuỳ chọn) */}
        <div className="space-y-1.5">
          <label htmlFor="ship-note" className="block text-xs font-semibold text-ink">
            Note to Courier / Warehouse (Optional)
          </label>
          <textarea
            id="ship-note"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Fragile items, deliver during office hours..."
            disabled={submitting}
            className="w-full rounded border border-input bg-surface p-2.5 font-sans text-sm text-ink placeholder:text-muted outline-none focus-visible:border-action focus-visible:ring-[3px] focus-visible:ring-ring/20 disabled:opacity-50"
          />
        </div>
      </div>

      <DialogFooter className="gap-2 sm:gap-0">
        <Button
          type="button"
          variant="secondary"
          onClick={onClose}
          disabled={submitting}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? (
            <>
              <Icon name="progress_activity" className="text-sm animate-spin" />
              Shipping...
            </>
          ) : (
            <>
              <Icon name="local_shipping" className="text-sm" />
              Confirm Handover
            </>
          )}
        </Button>
      </DialogFooter>
    </form>
  )
}

/**
 * FE-FAST-04: Hộp thoại bàn giao đơn hàng cho đơn vị vận chuyển (Thảo).
 * Dùng chung cho cả danh sách (/seller/orders) và chi tiết (/seller/orders/:id).
 */
export default function ShipOrderModal({ order, open, onOpenChange, onShipped }: ShipOrderModalProps) {
  if (!order) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && (
          <ShipOrderForm
            key={order.id}
            order={order}
            onClose={() => onOpenChange(false)}
            onShipped={onShipped}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
