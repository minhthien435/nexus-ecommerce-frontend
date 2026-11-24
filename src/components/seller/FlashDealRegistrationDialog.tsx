import { useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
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
import { FLASH_DEAL_DEFAULT_MAX_PER_BUYER, FLASH_DEAL_MIN_DISCOUNT_AMOUNT } from '@/utils/adminFlashDeals'
import { flashDiscountPercent } from '@/utils/flashDeal'
import {
  FLASH_DEAL_MAX_PER_BUYER_LIMIT,
  maxFlashPriceFor,
  validateRegistrationI18n,
  variantLabelOf,
  type I18nMessage,
  type RegistrationFormErrorsI18n,
} from '@/utils/flashDealRegistration'
import { currentIntlLocale, formatMoney, formatVND } from '@/utils/format'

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
  const { t } = useTranslation('seller')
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
  const [errors, setErrors] = useState<RegistrationFormErrorsI18n>({})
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
  const resolveError = (msg?: I18nMessage) =>
    msg ? (msg.params ? t(msg.key as never, msg.params) : t(msg.key as never)) : undefined

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting) return
    const values = { flashPrice: price, quotaQty: Number(quotaQty), maxPerBuyer: Number(maxPerBuyer) }
    const nextErrors = validateRegistrationI18n({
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
        title: isEdit ? t('flashDeals.dialog.toastEditSuccess') : t('flashDeals.dialog.toastCreateSuccess'),
        message: isEdit ? saved.productName : t('flashDeals.dialog.toastWaitReview', { name: saved.productName }),
      })
      onSaved(saved)
      onClose()
    } catch (err) {
      // Lỗi gắn với 1 ô thì hiện ngay dưới ô đó, còn lại hiện toast (câu thân thiện theo errorCode)
      const code = isApiError(err) ? err.errorCode : ''
      if (code === 'INVALID_FLASH_DEAL_PRICE') {
        setErrors({
          flashPrice:
            minOff != null
              ? { key: 'flashDeals.dialog.errInvalidDiscountMin', params: { pct: minOff } }
              : { key: 'flashDeals.dialog.errInvalidDiscountGeneric' },
        })
      } else if (code === 'INSUFFICIENT_STOCK') {
        setErrors({ quotaQty: { key: 'flashDeals.dialog.errInsufficientStock' } })
      } else {
        showToast({
          type: 'error',
          title: isEdit ? t('flashDeals.dialog.toastEditError') : t('flashDeals.dialog.toastCreateError'),
          message: toApiError(err).message,
        })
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
          {isEdit ? t('flashDeals.dialog.titleEdit') : t('flashDeals.dialog.titleCreate')}
        </DialogTitle>
        <DialogDescription>{t('flashDeals.dialog.desc', { title: campaign.title })}</DialogDescription>
      </DialogHeader>

      {isEdit || chosen ? (
        <ChosenSkuCard sku={chosen!} onChange={isEdit ? undefined : () => setChosen(null)} />
      ) : (
        <SkuPicker campaignId={campaign.id} onPick={choose} error={resolveError(errors.skuId)} />
      )}

      {chosen && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Field
            id="fdr-price"
            label={t('flashDeals.dialog.flashPriceLabel')}
            error={resolveError(errors.flashPrice)}
            hint={
              flashPrice && Number.isFinite(price) && off > 0
                ? t('flashDeals.dialog.discountOffHint', { pct: off, price: formatMoney(chosen.regularPrice) })
                : minOff != null
                  ? t('flashDeals.dialog.minOffHint', { pct: minOff })
                  : t('flashDeals.dialog.defaultOffHint', { amount: formatVND(FLASH_DEAL_MIN_DISCOUNT_AMOUNT) })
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
          <Field
            id="fdr-quota"
            label={t('flashDeals.dialog.unitsLabel')}
            error={resolveError(errors.quotaQty)}
            hint={t('flashDeals.dialog.inStockHint', { count: chosen.availableQty.toLocaleString(currentIntlLocale()) })}
          >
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
          <Field
            id="fdr-max"
            label={t('flashDeals.dialog.maxPerBuyerLabel')}
            error={resolveError(errors.maxPerBuyer)}
            hint={t('flashDeals.dialog.maxPerBuyerHint', { max: FLASH_DEAL_MAX_PER_BUYER_LIMIT })}
          >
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
          {t('flashDeals.dialog.cancel')}
        </Button>
        <Button type="submit" disabled={submitting || !chosen}>
          {submitting ? <Icon name="progress_activity" className="animate-spin text-[18px]" /> : <Icon name="send" className="text-[18px]" />}
          {submitting ? t('flashDeals.dialog.saving') : isEdit ? t('flashDeals.dialog.saveChanges') : t('flashDeals.dialog.sendForReview')}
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
  const { t } = useTranslation('seller')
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
          {t('flashDeals.dialog.regularPrice')} <span className="font-semibold text-ink">{formatMoney(sku.regularPrice)}</span> ·{' '}
          {t('flashDeals.dialog.inStock', { count: sku.availableQty })}
        </p>
      </div>
      {onChange && (
        <Button type="button" size="sm" variant="ghost" onClick={onChange}>
          {t('flashDeals.dialog.changeSku')}
        </Button>
      )}
    </div>
  )
}

function SkuPicker({ campaignId, onPick, error }: { campaignId: string; onPick: (sku: FlashDealEligibleSku) => void; error?: string }) {
  const { t } = useTranslation('seller')
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  const skus = useAsync(() => sellerFlashDealApi.listEligibleFlashDealSkus(campaignId, { q: query, limit: SKU_LIMIT }), [campaignId, query])

  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 text-xs font-semibold text-ink">{t('flashDeals.dialog.chooseSku')}</p>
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
          placeholder={t('flashDeals.dialog.searchPlaceholder')}
          aria-label={t('flashDeals.dialog.searchAria')}
          className="h-9"
        />
        <Button type="button" size="sm" variant="secondary" className="h-9" onClick={() => setQuery(text.trim())}>
          <Icon name="search" className="text-[18px]" />
          {t('flashDeals.dialog.searchBtn')}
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
          {query ? t('flashDeals.dialog.noMatch', { query }) : t('flashDeals.dialog.noEligible')}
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
                    <span className="text-muted">{t('flashDeals.dialog.inStock', { count: sku.availableQty })}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {skus.data && skus.data.meta.totalItems > skus.data.items.length && (
        <p className="m-0 text-xs text-muted">
          {t('flashDeals.dialog.showingOf', { shown: skus.data.items.length, total: skus.data.meta.totalItems })}
        </p>
      )}
      {error && (
        <p role="alert" className="m-0 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
