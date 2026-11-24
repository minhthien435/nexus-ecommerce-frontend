import { useMemo, useRef, useState } from 'react'
import { Field, Form, Formik, type FormikHelpers } from 'formik'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import * as Yup from 'yup'
import { sellerShopApi, toApiError } from '@/api'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import FormField from '@/components/common/FormField'
import ImageMenu from '@/components/common/ImageMenu'
import { SectionError } from '@/components/common/Section'
import { Button } from '@/components/ui/button'
import {
  MIN_ORDER_NET_SUBTOTAL_FOR_REPUTATION,
  MIN_SELLER_REPUTATION,
  ORDER_COMPLETION_REWARD_POINTS,
  REPUTATION_BUYER_COOLDOWN_DAYS,
  SHOP_PROFILE_COMPLETION_REWARD_POINTS,
} from '@/constants/business'
import { ROUTES } from '@/constants/routes'
import { DEFAULT_SHOP_BANNER } from '@/constants/shop'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { MyShop, UpdateShopBody } from '@/types'
import { currentIntlLocale, formatVND } from '@/utils/format'
import { PATTERNS } from '@/utils/validators'

const CARD = 'flex flex-col gap-4 rounded border border-line bg-surface p-4 sm:p-6'
const TEXTAREA =
  'min-h-28 w-full rounded border border-input bg-surface px-3 py-2 font-sans text-sm text-ink outline-none placeholder:text-muted focus-visible:border-action focus-visible:ring-[3px] focus-visible:ring-ring/20 aria-invalid:border-destructive'

// Logo / bìa đổi ngay trên thẻ bên trái (ImageMenu, lưu 1 request riêng), nên không nằm trong form: đổi ảnh không làm
// form nạp lại và mất chữ đang gõ dở
type Values = { [K in Exclude<keyof UpdateShopBody, 'logoUrl' | 'bannerUrl'>]-?: string }

/** Ô được xoá trống thì gửi null (BE: null = xoá; chuỗi rỗng bị báo email sai). phone, địa chỉ kho bắt buộc */
const NULLABLE: (keyof Values)[] = ['headline', 'description', 'email']

// Giới hạn theo UpdateSellerShopDto của BE (seller-shop.dto.ts)
const buildSchema = (t: TFunction<'seller'>) =>
  Yup.object({
    headline: Yup.string().trim().max(255, t('shop.validation.headlineMax')),
    description: Yup.string().trim().max(5000, t('shop.validation.descMax')),
    phone: Yup.string()
      .trim()
      .required(t('shop.validation.phoneRequired'))
      .matches(PATTERNS.phoneNumber, t('shop.validation.phonePattern')),
    email: Yup.string().trim().email(t('shop.validation.emailInvalid')).max(255, t('shop.validation.emailMax')),
    warehouseAddress: Yup.string()
      .trim()
      .required(t('shop.validation.warehouseRequired'))
      .min(5, t('shop.validation.warehouseMin'))
      .max(1000, t('shop.validation.warehouseMax')),
  })

const toValues = (shop: MyShop): Values => ({
  headline: shop.headline ?? '',
  description: shop.description ?? '',
  phone: shop.phone,
  email: shop.email ?? '',
  warehouseAddress: shop.warehouseAddress,
})

// /seller/shop: hồ sơ shop của seller (GET / PATCH /identity/seller/shop/me, BE 9a819c8).
// Tên shop, link, CCCD không sửa ở đây. Lưu 1 request, dùng luôn shop BE trả về.
export default function SellerShopPage() {
  const { t } = useTranslation('seller')
  const { showToast } = useToast()
  const shop = useAsync(() => sellerShopApi.getMyShop(), [])
  const submitting = useRef(false)
  const schema = useMemo(() => buildSchema(t), [t])

  const save = async (values: Values, { setErrors, resetForm }: FormikHelpers<Values>) => {
    const current = shop.data
    if (!current || submitting.current) return
    // Chỉ gửi ô đã đổi; ô được xoá trống gửi null
    const before = toValues(current)
    const body = Object.fromEntries(
      (Object.keys(values) as (keyof Values)[])
        .filter((key) => values[key].trim() !== before[key])
        .map((key) => [key, values[key].trim() === '' && NULLABLE.includes(key) ? null : values[key].trim()]),
    ) as UpdateShopBody
    submitting.current = true
    try {
      const saved = await sellerShopApi.updateMyShop(body)
      shop.setData(() => saved)
      resetForm({ values: toValues(saved) })
      showToast({ type: 'success', title: t('shop.toastSaved'), message: saved.name })
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors)
      showToast({ type: 'error', title: t('shop.toastSaveError'), message: error.message })
    } finally {
      submitting.current = false
    }
  }

  if (shop.error) return <SectionError error={shop.error} onRetry={shop.reload} />
  if (shop.loading && !shop.data) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        <div className="skeleton h-48 rounded" />
        <div className="skeleton h-64 rounded" />
      </div>
    )
  }

  const data = shop.data
  return (
    <div className="flex flex-col gap-4">
      <header>
        <p className="m-0 text-xs text-muted">{t('hubLabel')}</p>
        <h1 className="m-0 text-2xl font-semibold">{t('shop.title')}</h1>
      </header>

      {!data ? (
        <EmptyState
          icon="storefront"
          title={t('shop.emptyTitle')}
          description={t('shop.emptyDesc')}
          action={
            <Button asChild>
              <Link to={ROUTES.sellerRegister}>{t('shop.openShopBtn')}</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          {(data.status === 'SUSPENDED' || data.status === 'CLOSED') && <ShopStatusNotice shop={data} />}
          <div className="flex flex-col gap-4">
            <ShopSummary shop={data} onSaved={(saved) => shop.setData(() => saved)} />
            {data.status !== 'CLOSED' && <CloseShopCard shop={data} onClosed={(saved) => shop.setData(() => saved)} />}
          </div>

          <Formik initialValues={toValues(data)} validationSchema={schema} onSubmit={save} enableReinitialize>
            {({ isSubmitting, dirty, values, errors, touched }) => (
              <Form noValidate className={CARD} aria-labelledby="shop-form-title">
                <h2 id="shop-form-title" className="m-0 text-base font-semibold">
                  {t('shop.editTitle')}
                </h2>
                <FormField name="headline" label={t('shop.headlineLabel')} placeholder={t('shop.headlinePlaceholder')} maxLength={255} />
                <div className="flex flex-col gap-1">
                  <label htmlFor="field-description" className="text-[13px] font-semibold text-ink">
                    {t('shop.aboutLabel')}
                  </label>
                  <Field
                    as="textarea"
                    id="field-description"
                    name="description"
                    maxLength={5000}
                    aria-invalid={Boolean(touched.description && errors.description)}
                    className={TEXTAREA}
                    placeholder={t('shop.aboutPlaceholder')}
                  />
                  <p className="m-0 text-right text-xs text-muted tabular-nums">{t('shop.charCounter', { count: values.description.length })}</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField name="phone" label={t('shop.hotlineLabel')} required inputMode="tel" maxLength={12} />
                  <FormField name="email" label={t('shop.emailLabel')} type="email" inputMode="email" placeholder={t('shop.emailPlaceholder')} maxLength={255} />
                </div>
                <FormField name="warehouseAddress" label={t('shop.warehouseLabel')} required hint={t('shop.warehouseHint')} maxLength={1000} />
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <Button type="reset" variant="secondary" disabled={!dirty || isSubmitting}>
                    {t('shop.discardChanges')}
                  </Button>
                  <Button type="submit" disabled={!dirty || isSubmitting}>
                    {isSubmitting ? t('shop.saving') : t('shop.saveProfile')}
                  </Button>
                </div>
              </Form>
            )}
          </Formik>
        </div>
      )}
    </div>
  )
}

// Chỉ hiện đúng những gì BE trả (SellerShopView): không có cấp uy tín, số sản phẩm, CCCD
// Nhãn trạng thái shop (ShopStatus của BE)
const STATUS_CLASS: Record<MyShop['status'], string> = {
  ACTIVE: 'bg-success/10 text-success',
  PENDING: 'bg-amber/15 text-amber-on-white',
  SUSPENDED: 'bg-danger/10 text-danger',
  CLOSED: 'bg-canvas text-muted',
}

// 2 chữ cái đầu của tên shop, thay cho logo khi shop chưa có logo hoặc link hỏng (giống trang shop công khai)
const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter((word) => /\p{L}|\p{N}/u.test(word))
    .map((word) => word.match(/[\p{L}\p{N}]/u)?.[0] ?? '')
    .slice(0, 2)
    .join('')
    .toUpperCase()

// Chỉ hiện đúng những gì BE trả (SellerShopView): không có cấp uy tín, số sản phẩm, CCCD
// Logo và bìa bấm được như Facebook (View / Upload / Remove), lưu ngay bằng PATCH /identity/seller/shop/me
// Seller tự đóng shop: hỏi xác nhận vì không tự mở lại được. 1 request, dùng luôn shop BE trả (trang hiện khung "Your shop is closed")
function CloseShopCard({ shop, onClosed }: { shop: MyShop; onClosed: (saved: MyShop) => void }) {
  const { t } = useTranslation('seller')
  const { showToast } = useToast()
  const [open, setOpen] = useState(false)
  const close = async () => {
    try {
      onClosed(await sellerShopApi.closeMyShop())
      showToast({ type: 'success', title: t('shop.closeCard.toastClosed'), message: shop.name })
    } catch (error) {
      showToast({ type: 'error', title: t('shop.closeCard.toastCloseError'), message: toApiError(error).message })
      throw error
    }
  }
  return (
    <section aria-labelledby="close-shop-title" className="flex flex-col gap-2 rounded border border-danger/30 bg-surface p-4">
      <h2 id="close-shop-title" className="m-0 text-sm font-semibold text-ink">
        {t('shop.closeCard.title')}
      </h2>
      <p className="m-0 text-xs text-muted">{t('shop.closeCard.desc')}</p>
      <div>
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)} className="text-danger hover:not-disabled:border-danger hover:not-disabled:text-danger">
          {t('shop.closeCard.btn')}
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t('shop.closeCard.confirmTitle', { name: shop.name })}
        description={t('shop.closeCard.confirmDesc')}
        confirmLabel={t('shop.closeCard.confirmLabel')}
        destructive
        onConfirm={close}
      />
    </section>
  )
}

// Shop bị Admin đình chỉ / đóng: lý do + thời gian (BE cũng gửi email cho seller). Trải hết chiều ngang lưới
function ShopStatusNotice({ shop }: { shop: MyShop }) {
  const { t } = useTranslation('seller')
  const suspended = shop.status === 'SUSPENDED'
  const when = shop.statusChangedAt
    ? new Date(shop.statusChangedAt).toLocaleString(currentIntlLocale(), {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null
  return (
    <section role="alert" className="flex gap-3 rounded border border-danger/30 bg-danger/5 p-4 lg:col-span-2">
      <Icon name={suspended ? 'warning' : 'lock'} className="text-[24px] text-danger" />
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="m-0 text-base font-semibold text-ink">
          {suspended ? t('shop.statusNotice.suspendedTitle') : t('shop.statusNotice.closedTitle')}
        </h2>
        <p className="m-0 text-sm text-muted">
          {suspended ? t('shop.statusNotice.suspendedDesc') : t('shop.statusNotice.closedDesc')}
          {when && ` ${t('shop.statusNotice.changedOn', { when })}`}
        </p>
        {shop.statusReason && (
          <p className="m-0 text-sm break-words text-ink">
            <span className="font-semibold">{t('shop.statusNotice.reasonLabel')}</span> {shop.statusReason}
          </p>
        )}
        <p className="m-0 text-xs text-muted">{t('shop.statusNotice.appealNote')}</p>
      </div>
    </section>
  )
}

function ShopSummary({ shop, onSaved }: { shop: MyShop; onSaved: (saved: MyShop) => void }) {
  const { t } = useTranslation('seller')
  const [logoBroken, setLogoBroken] = useState(false)
  const saveImage = (field: 'logoUrl' | 'bannerUrl') => async (url: string | null) => {
    onSaved(await sellerShopApi.updateMyShop({ [field]: url }))
    if (field === 'logoUrl') setLogoBroken(false)
  }
  const locale = currentIntlLocale()
  const opened = new Date(shop.createdAt).toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' })
  const orderRule = t('reputation.orderRewardRule', {
    points: ORDER_COMPLETION_REWARD_POINTS,
    minSubtotal: formatVND(MIN_ORDER_NET_SUBTOTAL_FOR_REPUTATION),
    days: REPUTATION_BUYER_COOLDOWN_DAYS,
  })

  return (
    <section aria-label={t('shop.summary.ariaLabel')} className="overflow-hidden rounded border border-line bg-surface">
      {/* 1. Cover Banner: hiển thị trọn vẹn, không bị logo đè che chữ (Cách 1) */}
      <div className="relative aspect-[3/1] bg-canvas overflow-hidden border-b border-line">
        {/* Chưa có bìa hoặc link hỏng thì hiện bìa mặc định (chỉ hiển thị, không lưu) */}
        <img
          src={shop.bannerUrl || DEFAULT_SHOP_BANNER}
          alt=""
          className="size-full object-cover"
          onError={(e) => {
            if (!e.currentTarget.src.endsWith(DEFAULT_SHOP_BANNER)) e.currentTarget.src = DEFAULT_SHOP_BANNER
          }}
        />
        <div className="absolute top-2 right-2">
          <ImageMenu
            noun="cover"
            title={shop.name}
            imageUrl={shop.bannerUrl}
            folder="shops"
            onSave={saveImage('bannerUrl')}
            align="end"
            triggerLabel={t('shop.summary.changeCoverAria')}
            triggerClassName="inline-flex cursor-pointer items-center gap-1.5 rounded border-0 bg-black/55 px-2.5 py-1.5 text-xs font-semibold text-white outline-none hover:bg-black/70 focus-visible:ring-2 focus-visible:ring-white/70 disabled:cursor-wait"
          >
            {(busy) => (
              <>
                <Icon name={busy ? 'autorenew' : 'photo_camera'} className={cn('text-[16px]', busy && 'animate-spin')} />
                {busy ? t('shop.summary.saving') : t('shop.summary.changeCoverBtn')}
              </>
            )}
          </ImageMenu>
        </div>
      </div>

      {/* 2. Logo & Thông tin Shop: tách riêng bên dưới banner theo chuẩn Shopee Mall */}
      <div className="px-4 pb-4 sm:px-5 sm:pb-5">
        <div className="flex items-center gap-3.5 pt-4">
          <ImageMenu
            noun="logo"
            title={shop.name}
            imageUrl={shop.logoUrl}
            folder="shops"
            onSave={saveImage('logoUrl')}
            triggerLabel={t('shop.summary.changeLogoAria')}
            triggerClassName="group relative z-10 shrink-0 cursor-pointer rounded-full border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-action/40 disabled:cursor-wait"
          >
            {(busy) => (
              <>
                <span className="flex size-16 items-center justify-center overflow-hidden rounded-full border border-line bg-brand-tint shadow-xs">
                  {shop.logoUrl && !logoBroken ? (
                    <img src={shop.logoUrl} alt="" className="size-full object-cover" onError={() => setLogoBroken(true)} />
                  ) : (
                    <span aria-hidden className="text-xl font-bold text-action">
                      {initialsOf(shop.name) || <Icon name="storefront" className="text-[28px]" />}
                    </span>
                  )}
                </span>
                {/* Rê chuột / focus: phủ mờ kèm máy ảnh; đang lưu: vòng xoay */}
                <span
                  className={cn(
                    'absolute inset-0 flex items-center justify-center rounded-full bg-black/40 text-white transition-opacity',
                    busy ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100',
                  )}
                  aria-hidden
                >
                  <Icon name={busy ? 'autorenew' : 'photo_camera'} className={cn('text-[20px]', busy && 'animate-spin')} />
                </span>
                <span className="absolute right-0 bottom-0 flex size-5 items-center justify-center rounded-full border border-surface bg-canvas text-ink shadow-xs" aria-hidden>
                  <Icon name="photo_camera" className="text-[12px]" />
                </span>
              </>
            )}
          </ImageMenu>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="m-0 truncate text-lg font-bold text-ink" title={shop.name}>
              {shop.name}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${STATUS_CLASS[shop.status]}`}>
                {t(`shop.status.${shop.status}` as never)}
              </span>
              <span className="inline-flex items-center gap-1 rounded border border-line bg-canvas px-1.5 py-0.5 text-[11px] font-bold text-ink tabular-nums">
                <Icon name="shield" className="text-[13px] text-action" />
                {t('shop.summary.reputation', { score: shop.reputationScore })}
              </span>
            </div>
          </div>
        </div>

        {shop.headline && <p className="m-0 mt-3 text-sm text-muted">{shop.headline}</p>}

        <Link
          to={ROUTES.shop(shop.slug)}
          className="mt-3 inline-flex max-w-full items-center gap-1.5 rounded bg-canvas px-2.5 py-1.5 text-sm font-medium text-action hover:underline"
        >
          <span className="truncate">nexus.vn/shop/{shop.slug}</span>
          <Icon name="open_in_new" className="shrink-0 text-[16px]" />
        </Link>

        <dl className="m-0 mt-4 grid grid-cols-3 divide-x divide-line rounded border border-line text-center">
          <div className="flex flex-col gap-0.5 px-2 py-2.5">
            <dt className="text-[11px] text-muted">{t('shop.summary.followers')}</dt>
            <dd className="m-0 text-base font-semibold tabular-nums">{shop.followerCount.toLocaleString(locale)}</dd>
          </div>
          <div className="flex flex-col gap-0.5 px-2 py-2.5">
            <dt className="text-[11px] text-muted">{t('shop.summary.rating')}</dt>
            <dd className="m-0 text-base font-semibold tabular-nums">
              {shop.reviewCount > 0 ? (
                <span className="inline-flex items-center gap-0.5">
                  <Icon name="star" className="text-[16px] text-amber" />
                  {shop.ratingAvg.toFixed(1)}
                  <span className="text-xs font-normal text-muted">({shop.reviewCount.toLocaleString(locale)})</span>
                </span>
              ) : (
                <span className="text-sm font-medium text-muted">{t('shop.summary.noReviews')}</span>
              )}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5 px-2 py-2.5">
            <dt className="text-[11px] text-muted">{t('shop.summary.opened')}</dt>
            <dd className="m-0 text-sm font-semibold">{opened}</dd>
          </div>
        </dl>

        {shop.reputationScore < 100 && (
          <div className="mt-3 rounded border border-line bg-canvas p-3 text-xs text-muted">
            <p className="m-0 font-semibold text-ink">
              {t('shop.summary.growTitle', { min: MIN_SELLER_REPUTATION })}
            </p>
            <ul className="m-0 mt-1 list-disc pl-4 space-y-0.5">
              <li>{t('shop.summary.growProfile', { points: SHOP_PROFILE_COMPLETION_REWARD_POINTS })}</li>
              <li>{t('shop.summary.growOrders', { rule: orderRule })}</li>
            </ul>
          </div>
        )}

        <p className="m-0 mt-3 text-xs text-muted">{t('shop.summary.contactTeamNote')}</p>
      </div>
    </section>
  )
}
