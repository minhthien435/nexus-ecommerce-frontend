import { useState, type FormEvent, type ReactNode } from 'react'
import { isApiError, sellerFlashDealApi, toApiError } from '@/api'
import Icon from '@/components/common/Icon'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { FlashDealEligibleSku, FlashDealRegistration, SellerFlashDealCampaign } from '@/types'
import { FLASH_DEAL_DEFAULT_MAX_PER_BUYER } from '@/utils/adminFlashDeals'
import { flashDiscountPercent } from '@/utils/flashDeal'
import {
  FLASH_DEAL_MAX_PER_BUYER_LIMIT,
  maxFlashPriceFor,
  validateRegistration,
  variantLabelOf,
  type RegistrationFormErrors,
} from '@/utils/flashDealRegistration'
import { formatMoney } from '@/utils/format'

const SKU_LIMIT = 20
/** Đợt không đặt % giảm tối thiểu thì gợi ý sẵn giá giảm 10% */
const SUGGESTED_DISCOUNT = 10

interface Props {
  campaign: SellerFlashDealCampaign
  /** null = đăng ký mới, có = sửa đăng ký đang chờ duyệt */
  registration: FlashDealRegistration | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: (saved: FlashDealRegistration) => void
}

export default function FlashDealRegistrationDialog({ campaign, registration, open, onOpenChange, onSaved }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        {open && (
          <RegistrationForm
            key={registration?.id ?? 'new'}
            campaign={campaign}
            registration={registration}
            onSaved={onSaved}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

/** SKU đang chọn: lấy từ danh sách SKU đủ điều kiện (đăng ký mới) hoặc từ đăng ký đang sửa */
interface ChosenSku {
  skuId: string
  productName: string
  imageUrl: string | null
  skuCode: string
  variantAttributes: Record<string, string> | null
  regularPrice: number
  availableQty: number
}

const fromEligible = (sku: FlashDealEligibleSku): ChosenSku => ({ ...sku, regularPrice: sku.price })

function suggestedPrice(regularPrice: number, minDiscountPercent: number | null) {
  return maxFlashPriceFor(regularPrice, Math.max(minDiscountPercent ?? 0, SUGGESTED_DISCOUNT))
}

function RegistrationForm({
  campaign,
  registration,
  onSaved,
  onClose,
}: {
  campaign: SellerFlashDealCampaign
  registration: FlashDealRegistration | null
  onSaved: (saved: FlashDealRegistration) => void
  onClose: () => void
}) {
  const { showToast } = useToast()
  const isEdit = Boolean(registration)
  const [chosen, setChosen] = useState<ChosenSku | null>(
    registration
      ? {
          skuId: registration.skuId,
          productName: registration.productName,
          imageUrl: registration.imageUrl,
          skuCode: registration.skuCode,
          variantAttributes: registration.variantAttributes,
          regularPrice: registration.regularPrice,
          availableQty: registration.availableQty,
        }
      : null,
  )
  const [flashPrice, setFlashPrice] = useState(registration ? String(registration.flashPrice) : '')
  const [quotaQty, setQuotaQty] = useState(registration ? String(registration.quotaQty) : '')
  const [maxPerBuyer, setMaxPerBuyer] = useState(String(registration?.maxPerBuyer ?? FLASH_DEAL_DEFAULT_MAX_PER_BUYER))
  const [errors, setErrors] = useState<RegistrationFormErrors>({})
  const [submitting, setSubmitting] = useState(false)

  const choose = (sku: FlashDealEligibleSku) => {
    const next = fromEligible(sku)
    setChosen(next)
    setFlashPrice(String(suggestedPrice(next.regularPrice, campaign.minDiscountPercent)))
    setQuotaQty(String(Math.min(10, next.availableQty)))
    setErrors({})
  }

  const price = Number(flashPrice)
  const off = chosen && flashPrice ? flashDiscountPercent(price, chosen.regularPrice) : 0
  const minOff = campaign.minDiscountPercent

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting) return
    const values = { flashPrice: price, quotaQty: Number(quotaQty), maxPerBuyer: Number(maxPerBuyer) }
    const nextErrors = validateRegistration({
      skuId: chosen?.skuId ?? null,
      regularPrice: chosen?.regularPrice ?? 0,
      availableQty: chosen?.availableQty ?? 0,
      minDiscountPercent: minOff,
      ...values,
    })
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0 || !chosen) return

    setSubmitting(true)
    try {
      const saved = registration
        ? await sellerFlashDealApi.updateFlashDealRegistration(registration.id, values)
        : await sellerFlashDealApi.createFlashDealRegistration(campaign.id, { skuId: chosen.skuId, ...values })
      showToast({
        type: 'success',
        title: isEdit ? 'Registration updated' : 'SKU registered',
        message: isEdit ? saved.productName : `${saved.productName} is waiting for review.`,
      })
      onSaved(saved)
      onClose()
    } catch (err) {
      // Lỗi gắn với 1 ô thì hiện ngay dưới ô đó, còn lại hiện toast (câu thân thiện theo errorCode)
      const code = isApiError(err) ? err.errorCode : ''
      if (code === 'INVALID_FLASH_DEAL_PRICE') {
        setErrors({
          flashPrice: minOff != null ? `This flash sale needs at least ${minOff}% off.` : 'The flash price does not give a big enough discount.',
        })
      } else if (code === 'INSUFFICIENT_STOCK') {
        setErrors({ quotaQty: 'The quota is more than the stock you have. Lower it or restock first.' })
      } else {
        showToast({ type: 'error', title: isEdit ? 'Could not update registration' : 'Could not register this SKU', message: toApiError(err).message })
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Icon name="bolt" className="text-[22px] text-price" />
          {isEdit ? 'Edit registration' : 'Register a SKU'}
        </DialogTitle>
        <DialogDescription>
          {campaign.title}. Nexus reviews your offer before the sale starts. You can change or withdraw it while it is waiting for review.
        </DialogDescription>
      </DialogHeader>

      {isEdit || chosen ? (
        <ChosenSkuCard sku={chosen!} onChange={isEdit ? undefined : () => setChosen(null)} />
      ) : (
        <SkuPicker campaignId={campaign.id} onPick={choose} error={errors.skuId} />
      )}

      {chosen && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Field
            id="fdr-price"
            label="Flash price (₫)"
            error={errors.flashPrice}
            hint={
              flashPrice && Number.isFinite(price) && off > 0
                ? `${off}% off ${formatMoney(chosen.regularPrice)}`
                : minOff != null
                  ? `At least ${minOff}% off`
                  : 'At least 5% or 1,000₫ off'
            }
          >
            <Input
              id="fdr-price"
              inputMode="numeric"
              value={flashPrice}
              disabled={submitting}
              onChange={(e) => {
                setFlashPrice(e.target.value.replace(/[^\d]/g, ''))
                if (errors.flashPrice) setErrors((prev) => ({ ...prev, flashPrice: undefined }))
              }}
              aria-invalid={Boolean(errors.flashPrice)}
              className={cn('tabular-nums', errors.flashPrice && 'border-danger')}
            />
          </Field>
          <Field id="fdr-quota" label="Units for the sale" error={errors.quotaQty} hint={`${chosen.availableQty.toLocaleString('en-US')} in stock`}>
            <Input
              id="fdr-quota"
              inputMode="numeric"
              value={quotaQty}
              disabled={submitting}
              onChange={(e) => {
                setQuotaQty(e.target.value.replace(/[^\d]/g, ''))
                if (errors.quotaQty) setErrors((prev) => ({ ...prev, quotaQty: undefined }))
              }}
              aria-invalid={Boolean(errors.quotaQty)}
              className={cn('tabular-nums', errors.quotaQty && 'border-danger')}
            />
          </Field>
          <Field id="fdr-max" label="Max per buyer" error={errors.maxPerBuyer} hint={`1 to ${FLASH_DEAL_MAX_PER_BUYER_LIMIT}`}>
            <Input
              id="fdr-max"
              inputMode="numeric"
              value={maxPerBuyer}
              disabled={submitting}
              onChange={(e) => {
                setMaxPerBuyer(e.target.value.replace(/[^\d]/g, ''))
                if (errors.maxPerBuyer) setErrors((prev) => ({ ...prev, maxPerBuyer: undefined }))
              }}
              aria-invalid={Boolean(errors.maxPerBuyer)}
              className={cn('tabular-nums', errors.maxPerBuyer && 'border-danger')}
            />
          </Field>
        </div>
      )}

      <DialogFooter className="pt-1">
        <Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting || !chosen}>
          {submitting ? <Icon name="progress_activity" className="animate-spin text-[18px]" /> : <Icon name="send" className="text-[18px]" />}
          {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Send for review'}
        </Button>
      </DialogFooter>
    </form>
  )
}

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-ink">
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="m-0 text-xs text-danger">
          {error}
        </p>
      ) : (
        hint && <p className="m-0 text-[11px] text-muted tabular-nums">{hint}</p>
      )}
    </div>
  )
}

function SkuThumb({ src, alt }: { src: string | null; alt: string }) {
  return (
    <img
      src={src || FALLBACK_PRODUCT_IMAGE}
      alt={alt}
      className="size-12 shrink-0 rounded border border-line bg-canvas object-cover"
      onError={(e) => {
        e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
      }}
    />
  )
}

function ChosenSkuCard({ sku, onChange }: { sku: ChosenSku; onChange?: () => void }) {
  const variant = variantLabelOf(sku.variantAttributes)
  return (
    <div className="flex items-center gap-3 rounded border border-line bg-canvas/50 p-3">
      <SkuThumb src={sku.imageUrl} alt={sku.productName} />
      <div className="min-w-0 flex-1">
        <p className="m-0 line-clamp-1 text-sm font-medium">{sku.productName}</p>
        <p className="m-0 truncate text-xs text-muted">
          {variant && `${variant} · `}
          <span className="font-mono">{sku.skuCode}</span>
        </p>
        <p className="m-0 text-xs text-muted tabular-nums">
          Regular price <span className="font-semibold text-ink">{formatMoney(sku.regularPrice)}</span> · {sku.availableQty} in stock
        </p>
      </div>
      {onChange && (
        <Button type="button" size="sm" variant="ghost" onClick={onChange}>
          Change
        </Button>
      )}
    </div>
  )
}

function SkuPicker({ campaignId, onPick, error }: { campaignId: string; onPick: (sku: FlashDealEligibleSku) => void; error?: string }) {
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  const skus = useAsync(() => sellerFlashDealApi.listEligibleFlashDealSkus(campaignId, { q: query, limit: SKU_LIMIT }), [campaignId, query])

  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 text-xs font-semibold text-ink">Choose a SKU</p>
      <div className="flex gap-2" role="search">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              setQuery(text.trim())
            }
          }}
          placeholder="Search your products or SKU code"
          aria-label="Search your products"
          className="h-9"
        />
        <Button type="button" size="sm" variant="secondary" className="h-9" onClick={() => setQuery(text.trim())}>
          <Icon name="search" className="text-[18px]" />
          Search
        </Button>
      </div>

      {skus.error ? (
        <p className="m-0 text-sm text-danger">{toApiError(skus.error).message}</p>
      ) : !skus.data ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="skeleton h-16 rounded" />
          ))}
        </div>
      ) : skus.data.items.length === 0 ? (
        <p className="m-0 rounded border border-dashed border-line p-4 text-center text-sm text-muted">
          {query
            ? `No SKUs match “${query}”.`
            : 'No SKUs can join this sale. A SKU needs stock, must not be in an auction, and each product can join once.'}
        </p>
      ) : (
        <ul className="m-0 flex max-h-72 list-none flex-col gap-1.5 overflow-y-auto p-0">
          {skus.data.items.map((sku) => {
            const variant = variantLabelOf(sku.variantAttributes)
            return (
              <li key={sku.skuId}>
                <button
                  type="button"
                  onClick={() => onPick(sku)}
                  className="flex w-full cursor-pointer items-center gap-3 rounded border border-line bg-surface p-2.5 text-left transition-colors hover:border-action"
                >
                  <SkuThumb src={sku.imageUrl} alt={sku.productName} />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 text-sm font-medium">{sku.productName}</span>
                    <span className="block truncate text-xs text-muted">
                      {variant && `${variant} · `}
                      <span className="font-mono">{sku.skuCode}</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-xs tabular-nums">
                    <span className="block font-semibold">{formatMoney(sku.price)}</span>
                    <span className="text-muted">{sku.availableQty} in stock</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {skus.data && skus.data.meta.totalItems > skus.data.items.length && (
        <p className="m-0 text-xs text-muted">Showing {skus.data.items.length} of {skus.data.meta.totalItems}. Search to find a specific product.</p>
      )}
      {error && (
        <p role="alert" className="m-0 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
