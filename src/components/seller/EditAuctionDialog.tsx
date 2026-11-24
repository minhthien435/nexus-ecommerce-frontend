import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { sellerApi, toApiError } from '@/api'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import type { Auction, UpdateAuctionBody } from '@/types'
import { isPastDateTimeLocal, minDateTimeLocal, minEndDateTimeLocal, toDateTimeLocal } from '@/utils/dateTimeInput'
import { formatDuration, formatMoney } from '@/utils/format'

// Cùng giới hạn với form tạo phiên (CreateAuctionPage) và BE (auction-lifecycle.constants.ts)
const MIN_START_PRICE = 50_000
const BID_STEPS = [10_000, 50_000, 100_000, 500_000]
const MIN_LEAD_MIN = 5
const MIN_DURATION_MIN = 60
const MAX_DURATION_H = 168

const toLocalInput = (iso: string | null) => toDateTimeLocal(iso)
const digits = (value: string) => value.replace(/\D/g, '')
const money = (value: string) => (value ? Number(value).toLocaleString('vi-VN') : '')

interface EditAuctionDialogProps {
  auction: Auction | null
  onOpenChange: (open: boolean) => void
  onSaved: (auction: Auction) => void
}

// Sửa phiên chưa bắt đầu (B1, PATCH /auctions/:idOrCode): giá khởi điểm, giá sàn, bước giá, giờ bắt đầu / kết thúc.
// Chỉ gửi field có đổi. Giá sàn BE không trả về (giấu với người mua) nên để trống nghĩa là giữ nguyên.
export default function EditAuctionDialog({ auction, onOpenChange, onSaved }: EditAuctionDialogProps) {
  return (
    <Dialog open={Boolean(auction)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {auction && <EditForm key={auction.id} auction={auction} onClose={() => onOpenChange(false)} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  )
}

function EditForm({ auction, onClose, onSaved }: { auction: Auction; onClose: () => void; onSaved: (auction: Auction) => void }) {
  const { t } = useTranslation('seller')
  const initial = {
    startPrice: String(auction.startPrice),
    bidStep: String(auction.bidStep),
    startsAt: toLocalInput(auction.startTime),
    endsAt: toLocalInput(auction.endTime),
  }
  const [startPrice, setStartPrice] = useState(initial.startPrice)
  const [reservePrice, setReservePrice] = useState('')
  const [bidStep, setBidStep] = useState(initial.bidStep)
  const [startsAt, setStartsAt] = useState(initial.startsAt)
  const [endsAt, setEndsAt] = useState(initial.endsAt)
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  // Mốc "bây giờ" lấy 1 lần khi mở hộp thoại (không gọi Date.now() lúc render); bấm Lưu thì kiểm tra lại với giờ thật
  const [openedAt] = useState(() => Date.now())
  const steps = BID_STEPS.includes(auction.bidStep) ? BID_STEPS : [...BID_STEPS, auction.bidStep].sort((a, b) => a - b)

  const start = Number(startPrice)
  const reserve = reservePrice ? Number(reservePrice) : null
  const startMs = startsAt ? new Date(startsAt).getTime() : NaN
  const endMs = endsAt ? new Date(endsAt).getTime() : NaN
  const errors: Partial<Record<'startPrice' | 'reservePrice' | 'startsAt' | 'endsAt', string>> = {}
  if (!startPrice || start < MIN_START_PRICE)
    errors.startPrice = t('auctions.edit.validation.startPriceMin', { min: formatMoney(MIN_START_PRICE) })
  if (reserve != null && reserve < start) errors.reservePrice = t('auctions.edit.validation.reservePriceMin')
  if (Number.isNaN(startMs)) errors.startsAt = t('auctions.edit.validation.startsAtRequired')
  else if (isPastDateTimeLocal(startsAt, openedAt)) errors.startsAt = t('auctions.edit.validation.pastTime')
  else if (startMs < openedAt + MIN_LEAD_MIN * 60_000)
    errors.startsAt = t('auctions.edit.validation.startLeadMin', { min: MIN_LEAD_MIN })
  if (Number.isNaN(endMs)) errors.endsAt = t('auctions.edit.validation.endsAtRequired')
  else if (!Number.isNaN(startMs)) {
    const minutes = (endMs - startMs) / 60_000
    if (minutes < MIN_DURATION_MIN) errors.endsAt = t('auctions.edit.validation.durationMin', { min: MIN_DURATION_MIN })
    else if (minutes > MAX_DURATION_H * 60) errors.endsAt = t('auctions.edit.validation.durationMax', { hours: MAX_DURATION_H })
  }
  const invalid = Object.keys(errors).length > 0

  // Dời giờ bắt đầu thì dời giờ kết thúc theo, giữ nguyên thời lượng (trước đây phiên bị ngắn lại / dài ra ngoài ý muốn).
  // Seller vẫn sửa riêng "Ends at" được sau đó
  const changeStartsAt = (value: string) => {
    const nextStartMs = value ? new Date(value).getTime() : NaN
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && !Number.isNaN(nextStartMs) && endMs > startMs) {
      setEndsAt(toLocalInput(new Date(nextStartMs + (endMs - startMs)).toISOString()))
    }
    setStartsAt(value)
  }

  // Chỉ gửi field có đổi
  const body: UpdateAuctionBody = {}
  if (startPrice !== initial.startPrice) body.startPrice = start
  if (reserve != null) body.reservePrice = reserve
  if (bidStep !== initial.bidStep) body.bidIncrement = Number(bidStep)
  if (startsAt !== initial.startsAt) body.startsAt = new Date(startsAt).toISOString()
  if (endsAt !== initial.endsAt) body.endsAt = new Date(endsAt).toISOString()
  const changed = Object.keys(body).length > 0

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setTouched(true)
    if (invalid || !changed || busy) return
    // Hộp thoại mở lâu: giờ bắt đầu có thể đã quá sát
    if (startMs < Date.now() + MIN_LEAD_MIN * 60_000) {
      setServerError(t('auctions.edit.validation.startLeadMin', { min: MIN_LEAD_MIN }))
      return
    }
    setBusy(true)
    setServerError(null)
    try {
      onSaved(await sellerApi.updateAuction(auction.code ?? auction.id, body))
      onClose()
    } catch (error) {
      setServerError(toApiError(error).message)
    } finally {
      setBusy(false)
    }
  }

  const fieldError = (name: keyof typeof errors) =>
    touched && errors[name] ? (
      <p role="alert" className="m-0 text-xs font-medium text-danger">
        {errors[name]}
      </p>
    ) : null

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{t('auctions.edit.title')}</DialogTitle>
        <DialogDescription>{t('auctions.edit.desc', { name: auction.product.name })}</DialogDescription>
      </DialogHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-start-price" className="text-xs font-semibold text-ink">
            {t('auctions.edit.startPriceLabel')}
          </label>
          <Input
            id="edit-start-price"
            inputMode="numeric"
            value={money(startPrice)}
            onChange={(e) => setStartPrice(digits(e.target.value))}
            disabled={busy}
            aria-invalid={Boolean(touched && errors.startPrice)}
            className="tabular-nums"
          />
          {fieldError('startPrice')}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-reserve-price" className="text-xs font-semibold text-ink">
            {t('auctions.edit.reservePriceLabel')} <span className="font-normal text-muted">{t('auctions.edit.optional')}</span>
          </label>
          <Input
            id="edit-reserve-price"
            inputMode="numeric"
            value={money(reservePrice)}
            onChange={(e) => setReservePrice(digits(e.target.value))}
            placeholder={t('auctions.edit.keepCurrent')}
            disabled={busy}
            aria-invalid={Boolean(touched && errors.reservePrice)}
            aria-describedby="edit-reserve-hint"
            className="tabular-nums"
          />
          {fieldError('reservePrice') ?? (
            <p id="edit-reserve-hint" className="m-0 text-xs text-muted">
              {t('auctions.edit.reserveHint')}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-bid-step" className="text-xs font-semibold text-ink">
            {t('auctions.edit.bidIncrementLabel')}
          </label>
          <NativeSelect id="edit-bid-step" value={bidStep} onChange={(e) => setBidStep(e.target.value)} disabled={busy}>
            {steps.map((step) => (
              <option key={step} value={step}>
                {formatMoney(step)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="hidden sm:block" />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-starts-at" className="text-xs font-semibold text-ink">
            {t('auctions.edit.startsAtLabel')}
          </label>
          <Input
            id="edit-starts-at"
            type="datetime-local"
            // Lịch không cho chọn giờ đã qua hoặc sát hơn thời gian chờ tối thiểu (góp ý mentor M2)
            min={minDateTimeLocal(openedAt, MIN_LEAD_MIN)}
            value={startsAt}
            onChange={(e) => changeStartsAt(e.target.value)}
            disabled={busy}
            aria-invalid={Boolean(touched && errors.startsAt)}
          />
          {fieldError('startsAt')}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-ends-at" className="text-xs font-semibold text-ink">
            {t('auctions.edit.endsAtLabel')}
          </label>
          <Input
            id="edit-ends-at"
            type="datetime-local"
            min={minEndDateTimeLocal(startsAt, MIN_DURATION_MIN, openedAt)}
            value={endsAt}
            onChange={(e) => setEndsAt(e.target.value)}
            disabled={busy}
            aria-invalid={Boolean(touched && errors.endsAt)}
          />
          {fieldError('endsAt')}
        </div>
        {/* Thời lượng phiên để seller kiểm tra nhanh sau khi dời giờ */}
        {!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs > startMs && (
          <p className="m-0 flex items-center gap-1 text-xs text-muted sm:col-span-2">
            <Icon name="schedule" className="text-[16px]" />
            {t('auctions.edit.durationPrefix')}{' '}
            <strong className="font-semibold text-ink">{formatDuration((endMs - startMs) / 60_000)}</strong>
            <span>{t('auctions.edit.movesEndHint')}</span>
          </p>
        )}
      </div>

      {serverError && (
        <p role="alert" className="m-0 flex items-center gap-1 text-xs font-medium text-danger">
          <Icon name="error" className="text-[16px]" />
          {serverError}
        </p>
      )}

      <DialogFooter className="gap-2">
        <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
          {t('auctions.edit.back')}
        </Button>
        <Button type="submit" disabled={busy || !changed}>
          {busy ? t('auctions.edit.saving') : t('auctions.edit.saveChanges')}
        </Button>
      </DialogFooter>
    </form>
  )
}
