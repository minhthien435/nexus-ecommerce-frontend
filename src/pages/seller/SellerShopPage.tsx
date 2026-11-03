import { useRef, useState } from 'react'
import { Field, Form, Formik, type FormikHelpers } from 'formik'
import { Link } from 'react-router'
import * as Yup from 'yup'
import { sellerShopApi, toApiError } from '@/api'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import FormField from '@/components/common/FormField'
import ImageField from '@/components/common/ImageField'
import { SectionError } from '@/components/common/Section'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { DEFAULT_SHOP_BANNER } from '@/constants/shop'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import type { MyShop, UpdateShopBody } from '@/types'
import { IMAGE_LINK_MESSAGE, isImageLink } from '@/utils/imageLink'
import { PATTERNS } from '@/utils/validators'

const CARD = 'flex flex-col gap-4 rounded border border-line bg-surface p-4 sm:p-6'
const TEXTAREA =
  'min-h-28 w-full rounded border border-input bg-surface px-3 py-2 font-sans text-sm text-ink outline-none placeholder:text-muted focus-visible:border-action focus-visible:ring-[3px] focus-visible:ring-ring/20 aria-invalid:border-destructive'

type Values = { [K in keyof UpdateShopBody]-?: string }

/** Ô được xoá trống thì gửi null (BE: null = xoá; chuỗi rỗng bị báo link / email sai). phone, địa chỉ kho bắt buộc */
const NULLABLE: (keyof Values)[] = ['headline', 'description', 'logoUrl', 'bannerUrl', 'email']

// Link ảnh chỉ kiểm tra khi người dùng sửa ô đó: link đang lưu (vd ảnh cũ, link nội bộ) không chặn việc lưu ô khác.
// Ảnh kéo thả cũng là link (BE trả sau khi tải lên)
const httpsLink = (saved: string) =>
  Yup.string()
    .trim()
    .test('link', IMAGE_LINK_MESSAGE, (value) => !value || value === saved || isImageLink(value))
    .test('length', 'Up to 2,048 characters', (value) => !value || value.startsWith('data:') || value.length <= 2048)

// Giới hạn theo UpdateSellerShopDto của BE (seller-shop.dto.ts)
const schemaFor = (saved: Values) =>
  Yup.object({
    headline: Yup.string().trim().max(255, 'Up to 255 characters'),
    description: Yup.string().trim().max(5000, 'Up to 5,000 characters'),
    logoUrl: httpsLink(saved.logoUrl),
    bannerUrl: httpsLink(saved.bannerUrl),
    phone: Yup.string().trim().required('Enter the shop hotline').matches(PATTERNS.phoneNumber, 'Enter a Vietnamese phone number, e.g. 0901234567'),
    email: Yup.string().trim().email('Enter a valid email address').max(255, 'Up to 255 characters'),
    warehouseAddress: Yup.string().trim().required('Enter the warehouse address').min(5, 'At least 5 characters').max(1000, 'Up to 1,000 characters'),
  })

const toValues = (shop: MyShop): Values => ({
  headline: shop.headline ?? '',
  description: shop.description ?? '',
  logoUrl: shop.logoUrl ?? '',
  bannerUrl: shop.bannerUrl ?? '',
  phone: shop.phone,
  email: shop.email ?? '',
  warehouseAddress: shop.warehouseAddress,
})

// /seller/shop: hồ sơ shop của seller (GET / PATCH /identity/seller/shop/me, BE 9a819c8).
// Tên shop, link, CCCD không sửa ở đây. Lưu 1 request, dùng luôn shop BE trả về.
export default function SellerShopPage() {
  const { showToast } = useToast()
  const shop = useAsync(() => sellerShopApi.getMyShop(), [])
  const submitting = useRef(false)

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
      showToast({ type: 'success', title: 'Shop profile saved', message: saved.name })
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors)
      showToast({ type: 'error', title: 'Could not save the shop profile', message: error.message })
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
        <p className="m-0 text-xs text-muted">Seller Hub</p>
        <h1 className="m-0 text-2xl font-semibold">Shop profile</h1>
      </header>


      {!data ? (
        <EmptyState
          icon="storefront"
          title="You have not opened a shop yet"
          description="Open your shop to get a public shop page with your logo, banner and trust badge."
          action={
            <Button asChild>
              <Link to={ROUTES.sellerRegister}>Open your shop</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <ShopSummary shop={data} />

          <Formik initialValues={toValues(data)} validationSchema={schemaFor(toValues(data))} onSubmit={save} enableReinitialize>
            {({ isSubmitting, dirty, values, errors, touched }) => (
              <Form noValidate className={CARD} aria-labelledby="shop-form-title">
                <h2 id="shop-form-title" className="m-0 text-base font-semibold">
                  Edit profile
                </h2>
                <FormField name="headline" label="Slogan" placeholder="One line buyers see under your shop name" maxLength={255} />
                <div className="flex flex-col gap-1">
                  <label htmlFor="field-description" className="text-[13px] font-semibold text-ink">
                    About the shop
                  </label>
                  <Field
                    as="textarea"
                    id="field-description"
                    name="description"
                    maxLength={5000}
                    aria-invalid={Boolean(touched.description && errors.description)}
                    className={TEXTAREA}
                    placeholder="What you sell, where it comes from, your return policy…"
                  />
                  <p className="m-0 text-right text-xs text-muted tabular-nums">{values.description.length}/5000</p>
                </div>
                <div className="grid gap-4">
                  <ImageField name="logoUrl" label="Logo" shape="square" hint="Square image (1:1)" />
                  <ImageField name="bannerUrl" label="Banner" shape="wide" fallbackSrc={DEFAULT_SHOP_BANNER} hint="Wide image (3:1). Empty: Nexus shows the default banner." />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField name="phone" label="Hotline" required inputMode="tel" maxLength={12} />
                  <FormField name="email" label="Email" type="email" inputMode="email" placeholder="Optional, for order notices" maxLength={255} />
                </div>
                <FormField name="warehouseAddress" label="Warehouse address" required hint="Where couriers pick up and return parcels" maxLength={1000} />
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <Button type="reset" variant="secondary" disabled={!dirty || isSubmitting}>
                    Discard changes
                  </Button>
                  <Button type="submit" disabled={!dirty || isSubmitting}>
                    {isSubmitting ? 'Saving…' : 'Save profile'}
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
const STATUS_PILL: Record<MyShop['status'], { label: string; className: string }> = {
  ACTIVE: { label: 'Active', className: 'bg-success/10 text-success' },
  PENDING: { label: 'Pending review', className: 'bg-amber/15 text-amber-on-white' },
  SUSPENDED: { label: 'Suspended', className: 'bg-danger/10 text-danger' },
  CLOSED: { label: 'Closed', className: 'bg-canvas text-muted' },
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
function ShopSummary({ shop }: { shop: MyShop }) {
  const [logoBroken, setLogoBroken] = useState(false)
  const status = STATUS_PILL[shop.status]
  const opened = new Date(shop.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

  return (
    <section aria-label="Shop summary" className="overflow-hidden rounded border border-line bg-surface">
      <div className="relative h-28 bg-canvas sm:h-32">
        {/* Chưa có bìa hoặc link hỏng thì hiện bìa mặc định (chỉ hiển thị, không lưu) */}
        <img
          src={shop.bannerUrl || DEFAULT_SHOP_BANNER}
          alt=""
          className="size-full object-cover"
          onError={(e) => {
            if (!e.currentTarget.src.endsWith(DEFAULT_SHOP_BANNER)) e.currentTarget.src = DEFAULT_SHOP_BANNER
          }}
        />
      </div>

      <div className="px-4 pb-4 sm:px-5 sm:pb-5">
        {/* Chỉ logo nhô lên mép bìa; tên và nhãn nằm hẳn dưới bìa (pt-10 = phần logo nhô lên + khoảng cách) */}
        <div className="-mt-9 flex items-start gap-3">
          <div className="relative z-10 flex size-[72px] shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-surface bg-brand-tint shadow-xs">
            {shop.logoUrl && !logoBroken ? (
              <img src={shop.logoUrl} alt="" className="size-full object-cover" onError={() => setLogoBroken(true)} />
            ) : (
              <span aria-hidden className="text-xl font-bold text-action">
                {initialsOf(shop.name) || <Icon name="storefront" className="text-[28px]" />}
              </span>
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-1 pt-10">
            <p className="m-0 truncate text-lg font-semibold leading-tight" title={shop.name}>
              {shop.name}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${status.className}`}>{status.label}</span>
              <span className="inline-flex items-center gap-1 rounded bg-canvas px-1.5 py-0.5 text-[11px] font-bold text-ink tabular-nums">
                <Icon name="shield" className="text-[13px] text-action" />
                Reputation {shop.reputationScore}/100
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
            <dt className="text-[11px] text-muted">Followers</dt>
            <dd className="m-0 text-base font-semibold tabular-nums">{shop.followerCount.toLocaleString('en-US')}</dd>
          </div>
          <div className="flex flex-col gap-0.5 px-2 py-2.5">
            <dt className="text-[11px] text-muted">Rating</dt>
            <dd className="m-0 text-base font-semibold tabular-nums">
              {shop.reviewCount > 0 ? (
                <span className="inline-flex items-center gap-0.5">
                  <Icon name="star" className="text-[16px] text-amber" />
                  {shop.ratingAvg.toFixed(1)}
                  <span className="text-xs font-normal text-muted">({shop.reviewCount.toLocaleString('en-US')})</span>
                </span>
              ) : (
                <span className="text-sm font-medium text-muted">No reviews</span>
              )}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5 px-2 py-2.5">
            <dt className="text-[11px] text-muted">Opened</dt>
            <dd className="m-0 text-sm font-semibold">{opened}</dd>
          </div>
        </dl>

        <p className="m-0 mt-3 text-xs text-muted">Contact the Nexus team to change the shop name, link or ID number.</p>
      </div>
    </section>
  )
}
