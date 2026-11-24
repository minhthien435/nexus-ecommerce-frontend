import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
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
import { formatOrderDate, SELLER_CARRIER_OPTIONS } from '@/constants/orders'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { GhnShipResult, SellerOrderStatusUpdate } from '@/types'
import { formatMoney } from '@/utils/format'

export interface ShipOrderTarget {
  id: string
  orderCode: string
  buyerName?: string | null
  buyerPhone?: string | null
  recipientPhone?: string | null
  recipientAddress?: string | null
  totalAmount?: number
  currency?: string
}

export interface ShipOrderModalProps {
  order: ShipOrderTarget | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onShipped: (result: SellerOrderStatusUpdate) => void
}

type ShipMode = 'ghn' | 'manual'

interface ShipOrderFormProps {
  order: ShipOrderTarget
  onClose: () => void
  onShipped: (result: SellerOrderStatusUpdate) => void
}

/**
 * Map mã lỗi từ BE GHN sang thông báo chuẩn cho người bán (ee83576).
 * Lỗi gốc kỹ thuật chỉ ghi ra console.
 */
function mapGhnShipErrorKey(err: unknown): { key: string; fallbackMessage?: string } {
  const apiErr = toApiError(err)
  const code = (apiErr.errorCode || '').toUpperCase()
  const raw = `${apiErr.detail ?? ''} ${apiErr.message ?? ''}`.toLowerCase()

  if (code === 'GHN_CONFIG_MISSING' || code === 'GHN_ORIGIN_UNAVAILABLE') {
    return { key: 'orders.shipModal.ghnErrors.configMissing' }
  }

  if (
    code === 'GHN_CREATE_ORDER_FAILED' ||
    code === 'GHN_REQUEST_FAILED' ||
    code === 'GHN_GATEWAY_TIMEOUT'
  ) {
    return { key: 'orders.shipModal.ghnErrors.createFailed' }
  }

  // BE ab82834: GHN từ chối địa chỉ người mua (tên đường không thuộc phường)
  if (code === 'GHN_ADDRESS_INVALID' || raw.includes('to address conflict')) {
    return { key: 'orders.shipModal.ghnErrors.addressInvalid' }
  }

  // Đơn của địa chỉ cũ (chưa nâng cấp lên GHN v3 2 cấp Tỉnh -> Phường)
  if (
    code === 'ORDER_ADDRESS_INVALID' ||
    code === 'INVALID_ADDRESS' ||
    code === 'LEGACY_ADDRESS' ||
    raw.includes('địa chỉ') ||
    raw.includes('address') ||
    raw.includes('ghn_v3') ||
    apiErr.statusCode === 400
  ) {
    return { key: 'orders.shipModal.ghnErrors.legacyAddress' }
  }

  return apiErr.message
    ? { key: '', fallbackMessage: apiErr.message }
    : { key: 'orders.shipModal.ghnErrors.createFailed' }
}

function ShipOrderForm({ order, onClose, onShipped }: ShipOrderFormProps) {
  const { t } = useTranslation('seller')
  const { showToast } = useToast()
  const [mode, setMode] = useState<ShipMode>('ghn')

  // State cho tạo vận đơn GHN tự động
  const [ghnSubmitting, setGhnSubmitting] = useState(false)
  const [ghnError, setGhnError] = useState<{ key: string; fallbackMessage?: string } | null>(null)
  const [ghnSuccess, setGhnSuccess] = useState<GhnShipResult | null>(null)

  // State cho nhập thủ công
  const [carrierName, setCarrierName] = useState<string>(SELLER_CARRIER_OPTIONS[0].value)
  const [trackingCode, setTrackingCode] = useState(() => {
    const suffix = order.orderCode.replace(/[^A-Za-z0-9]/g, '').slice(-4) || '2026'
    return `GHN-NEXUS-${suffix}`
  })
  const [note, setNote] = useState('')
  const [manualError, setManualError] = useState<{ key: string; fallbackMessage?: string } | null>(null)
  const [manualSubmitting, setManualSubmitting] = useState(false)

  // 1. Tạo vận đơn GHN tự động qua POST /commerce/seller/orders/:id/ghn-ship
  const handleGhnShip = async () => {
    if (ghnSubmitting) return
    setGhnSubmitting(true)
    setGhnError(null)

    try {
      const result = await sellerOrdersApi.ghnShip(order.id)
      setGhnSuccess(result)
      showToast({
        type: 'success',
        title: t('orders.shipModal.ghnSuccessToastTitle'),
        message: t('orders.shipModal.ghnSuccessToastMsg', { code: order.orderCode }),
      })
      // Cập nhật trạng thái đơn tại chỗ sang SHIPPED (In-place update)
      onShipped(result)
    } catch (err) {
      // Lỗi gốc chỉ ghi console
      console.error('[ShipOrderModal] GHN Ship error:', err)
      const mapped = mapGhnShipErrorKey(err)
      setGhnError(mapped)
      showToast({
        type: 'error',
        title: t('orders.shipModal.ghnErrorToastTitle'),
        message: mapped.key ? t(mapped.key as never) : mapped.fallbackMessage,
      })
    } finally {
      setGhnSubmitting(false)
    }
  }

  // 2. Nhập thủ công qua PATCH /commerce/seller/orders/:id/ship
  const handleManualSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const trimmedTracking = trackingCode.trim()

    if (!trimmedTracking) {
      setManualError({ key: 'orders.shipModal.manualMissingTracking' })
      return
    }

    if (trimmedTracking.length > 100) {
      setManualError({ key: 'orders.shipModal.manualMaxTracking' })
      return
    }

    setManualError(null)
    setManualSubmitting(true)

    try {
      const result = await sellerOrdersApi.shipOrder(order.id, {
        carrierName: carrierName.trim() || SELLER_CARRIER_OPTIONS[0].value,
        trackingCode: trimmedTracking,
        note: note.trim() || undefined,
      })

      showToast({
        type: 'success',
        title: t('orders.shipModal.manualSuccessToastTitle'),
        message: t('orders.shipModal.manualSuccessToastMsg', {
          code: order.orderCode,
          carrier: carrierName,
          tracking: trimmedTracking,
        }),
      })

      onShipped(result)
      onClose()
    } catch (err) {
      console.error('[ShipOrderModal] Manual Ship error:', err)
      const apiErr = toApiError(err)
      setManualError(apiErr.message ? { key: '', fallbackMessage: apiErr.message } : { key: 'orders.shipModal.manualFallbackErr' })
      showToast({
        type: 'error',
        title: t('orders.shipModal.manualErrorToastTitle'),
        message: apiErr.message || t('orders.shipModal.manualErrorToastFallback'),
      })
    } finally {
      setManualSubmitting(false)
    }
  }

  const handleFillDemoCode = () => {
    const randomNum = Math.floor(100000 + Math.random() * 900000)
    setTrackingCode(`GHN-VN-${randomNum}`)
    setManualError(null)
  }

  const handleCopyTracking = (code: string) => {
    void navigator.clipboard.writeText(code)
    showToast({
      type: 'success',
      title: t('orders.shipModal.copiedTitle'),
      message: t('orders.shipModal.copiedMsg', { code }),
    })
  }

  const isBusy = ghnSubmitting || manualSubmitting
  const phone = order.recipientPhone || order.buyerPhone

  // Màn hình hoàn tất sau khi tạo vận đơn GHN thành công
  if (ghnSuccess) {
    return (
      <div className="flex flex-col gap-4">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <span className="flex size-9 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <Icon name="check_circle" className="text-[22px]" />
            </span>
            <div>
              <DialogTitle className="text-base sm:text-lg text-ink font-bold">
                {t('orders.shipModal.successTitle')}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted">
                {t('orders.shipModal.successDescBefore')}{' '}
                <span className="font-mono font-semibold text-ink">#{order.orderCode}</span>{' '}
                {t('orders.shipModal.successDescAfter')}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-3 rounded-lg border border-line bg-canvas/70 p-4 text-xs">
          <div className="flex items-center justify-between border-b border-line/60 pb-2">
            <span className="text-muted">{t('orders.shipModal.carrierLabel')}</span>
            <span className="font-semibold text-ink inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-emerald-600" />
              {ghnSuccess.carrierName || t('orders.shipModal.ghnDefaultCarrier')}
            </span>
          </div>

          <div className="flex items-center justify-between border-b border-line/60 pb-2">
            <span className="text-muted">{t('orders.shipModal.trackingCodeLabel')}</span>
            <div className="flex items-center gap-1.5">
              <span className="font-mono font-bold text-action text-sm">
                {ghnSuccess.trackingCode}
              </span>
              {ghnSuccess.trackingCode && (
                <button
                  type="button"
                  onClick={() => handleCopyTracking(ghnSuccess.trackingCode!)}
                  className="rounded p-1 text-muted hover:bg-surface hover:text-ink cursor-pointer"
                  title={t('orders.shipModal.copyTrackingTitle')}
                >
                  <Icon name="content_copy" className="text-xs" />
                </button>
              )}
            </div>
          </div>

          {ghnSuccess.totalFee > 0 && (
            <div className="flex items-center justify-between border-b border-line/60 pb-2">
              <span className="text-muted">{t('orders.shipModal.ghnShippingFee')}</span>
              <span className="font-semibold text-ink tabular-nums">
                {formatMoney(ghnSuccess.totalFee)}
              </span>
            </div>
          )}

          {ghnSuccess.expectedDeliveryTime && (
            <div className="flex items-center justify-between">
              <span className="text-muted">{t('orders.shipModal.estDelivery')}</span>
              <span className="font-semibold text-ink">
                {formatOrderDate(ghnSuccess.expectedDeliveryTime)}
              </span>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0 pt-2">
          {ghnSuccess.printUrl && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => window.open(ghnSuccess.printUrl!, '_blank', 'noopener,noreferrer')}
              className="gap-1.5"
            >
              <Icon name="print" className="text-sm" />
              {t('orders.shipModal.printA5')}
            </Button>
          )}
          <Button type="button" onClick={onClose}>
            {t('orders.shipModal.done')}
          </Button>
        </DialogFooter>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-ink">
          <Icon name="local_shipping" className="text-action text-[22px]" />
          {t('orders.shipModal.handOverTitle')}
        </DialogTitle>
        <DialogDescription>
          {t('orders.shipModal.handOverShip')}{' '}
          <span className="font-semibold text-ink font-mono">#{order.orderCode}</span>
          {order.buyerName ? ` ${t('orders.shipModal.handOverTo', { name: order.buyerName })}` : ''}.{' '}
          {t('orders.shipModal.handOverDescBase')}
        </DialogDescription>
      </DialogHeader>

      {/* Tabs chọn phương thức: GHN tự động vs Nhập thủ công */}
      <div className="flex border-b border-line">
        <button
          type="button"
          onClick={() => setMode('ghn')}
          disabled={isBusy}
          className={cn(
            'flex-1 border-b-2 py-2 text-xs font-semibold transition-colors cursor-pointer text-center',
            mode === 'ghn'
              ? 'border-action text-action'
              : 'border-transparent text-muted hover:text-ink',
          )}
        >
          {t('orders.shipModal.tabGhn')}
        </button>
        <button
          type="button"
          onClick={() => setMode('manual')}
          disabled={isBusy}
          className={cn(
            'flex-1 border-b-2 py-2 text-xs font-semibold transition-colors cursor-pointer text-center',
            mode === 'manual'
              ? 'border-action text-action'
              : 'border-transparent text-muted hover:text-ink',
          )}
        >
          {t('orders.shipModal.tabManual')}
        </button>
      </div>

      {mode === 'ghn' ? (
        /* CHẾ ĐỘ 1: TẠO VẬN ĐƠN GHN TỰ ĐỘNG */
        <div className="space-y-4 py-1">
          <div className="rounded-lg border border-line bg-canvas/60 p-3.5 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-ink">{t('orders.shipModal.courierPartner')}</span>
              <span className="inline-flex items-center gap-1 rounded bg-orange-100 dark:bg-orange-950 px-2 py-0.5 font-bold text-orange-700 dark:text-orange-300">
                {t('orders.shipModal.ghnDefaultCarrier')}
              </span>
            </div>

            {order.buyerName && (
              <div className="flex items-start justify-between gap-2">
                <span className="text-muted shrink-0">{t('orders.shipModal.recipient')}</span>
                <span className="font-semibold text-ink text-right truncate">
                  {order.buyerName} {phone ? `(${phone})` : ''}
                </span>
              </div>
            )}

            {order.recipientAddress && (
              <div className="flex items-start justify-between gap-2">
                <span className="text-muted shrink-0">{t('orders.shipModal.destination')}</span>
                <span className="text-muted text-right line-clamp-2">
                  {order.recipientAddress}
                </span>
              </div>
            )}

            <div className="border-t border-line/50 pt-2 text-[11px] text-muted flex items-center gap-1.5">
              <Icon name="info" className="text-action text-xs shrink-0" />
              <span>{t('orders.shipModal.ghnInfoHint')}</span>
            </div>
          </div>

          {ghnError && (
            <div className="rounded-md bg-destructive/10 p-3 text-xs text-destructive flex items-start gap-2">
              <Icon name="error" className="text-sm shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="m-0 font-medium">{ghnError.key ? t(ghnError.key as never) : ghnError.fallbackMessage}</p>
                <p className="m-0 mt-1 text-[11px] opacity-90">{t('orders.shipModal.ghnTip')}</p>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={isBusy}
            >
              {t('orders.shipModal.cancel')}
            </Button>
            <Button
              type="button"
              onClick={handleGhnShip}
              disabled={isBusy}
              className="bg-action text-white hover:bg-action/90"
            >
              {ghnSubmitting ? (
                <>
                  <Icon name="progress_activity" className="text-sm animate-spin" />
                  {t('orders.shipModal.creatingWaybill')}
                </>
              ) : (
                <>
                  <Icon name="local_shipping" className="text-sm" />
                  {t('orders.shipModal.createWaybillAndShip')}
                </>
              )}
            </Button>
          </DialogFooter>
        </div>
      ) : (
        /* CHẾ ĐỘ 2: NHẬP THỦ CÔNG */
        <form onSubmit={handleManualSubmit} className="flex flex-col gap-4">
          <div className="space-y-4 py-1">
            {/* Chọn đơn vị vận chuyển */}
            <div className="space-y-1.5">
              <label htmlFor="carrier-select" className="block text-xs font-semibold text-ink">
                {t('orders.shipModal.shippingCourier')} <span className="text-rose-500">*</span>
              </label>
              <NativeSelect
                id="carrier-select"
                value={carrierName}
                onChange={(e) => setCarrierName(e.target.value)}
                disabled={isBusy}
              >
                {SELLER_CARRIER_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {t(`orders.carriers.${c.value}` as never, { defaultValue: c.label })}
                  </option>
                ))}
              </NativeSelect>
            </div>

            {/* Nhập mã vận đơn */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="tracking-input" className="block text-xs font-semibold text-ink">
                  {t('orders.shipModal.trackingInputLabel')} <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={handleFillDemoCode}
                  disabled={isBusy}
                  className="text-[11px] font-medium text-action hover:underline disabled:opacity-50 cursor-pointer"
                >
                  {t('orders.shipModal.generateSample')}
                </button>
              </div>
              <Input
                id="tracking-input"
                type="text"
                value={trackingCode}
                onChange={(e) => {
                  setTrackingCode(e.target.value)
                  if (manualError) setManualError(null)
                }}
                placeholder={t('orders.shipModal.trackingPlaceholder')}
                disabled={isBusy}
                className={manualError ? 'border-destructive focus-visible:ring-destructive/20 font-mono text-sm' : 'font-mono text-sm'}
                autoFocus
              />
              {manualError ? (
                <p className="m-0 text-xs text-destructive flex items-center gap-1">
                  <Icon name="error" className="text-xs" />
                  {manualError.key ? t(manualError.key as never) : manualError.fallbackMessage}
                </p>
              ) : (
                <p className="m-0 text-[11px] text-muted">{t('orders.shipModal.trackingHint')}</p>
              )}
            </div>

            {/* Ghi chú vận chuyển (tuỳ chọn) */}
            <div className="space-y-1.5">
              <label htmlFor="ship-note" className="block text-xs font-semibold text-ink">
                {t('orders.shipModal.noteLabel')}
              </label>
              <textarea
                id="ship-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t('orders.shipModal.notePlaceholder')}
                disabled={isBusy}
                className="w-full rounded border border-input bg-surface p-2.5 font-sans text-sm text-ink placeholder:text-muted outline-none focus-visible:border-action focus-visible:ring-[3px] focus-visible:ring-ring/20 disabled:opacity-50"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={isBusy}
            >
              {t('orders.shipModal.cancel')}
            </Button>
            <Button type="submit" disabled={isBusy}>
              {manualSubmitting ? (
                <>
                  <Icon name="progress_activity" className="text-sm animate-spin" />
                  {t('orders.shipModal.shippingBtn')}
                </>
              ) : (
                <>
                  <Icon name="local_shipping" className="text-sm" />
                  {t('orders.shipModal.confirmHandover')}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      )}
    </div>
  )
}

/**
 * FE-02 / FE-FAST-04: Hộp thoại bàn giao đơn hàng cho đơn vị vận chuyển (Thảo).
 * Hỗ trợ tạo vận đơn GHN tự động qua API GHN thật (ghnShip) và nhập thủ công.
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
