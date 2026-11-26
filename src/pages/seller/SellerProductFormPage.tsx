import { useEffect, useMemo, useRef } from 'react'
import { Field, Form, Formik, useFormikContext, type FormikHelpers } from 'formik'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { catalogApi, isSampleData, sellerProductsApi, toApiError } from '@/api'
import FormField from '@/components/common/FormField'
import Icon from '@/components/common/Icon'
import SampleDataNote from '@/components/common/SampleDataNote'
import { SectionError } from '@/components/common/Section'
import ProductImagesField from '@/components/seller/ProductImagesField'
import ProductMedia360Section from '@/components/seller/ProductMedia360Section'
import ProductStatusBadge from '@/components/seller/ProductStatusBadge'
import SkuFields from '@/components/seller/SkuFields'
import {
  EMPTY_PRODUCT,
  fromProduct,
  leafCategories,
  productSchemaFor,
  toProductBody,
  toSkuBody,
  toSkuRow,
  type ProductFormValues,
  type SkuRow,
} from '@/components/seller/productForm'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { SellerProduct } from '@/types'
import { scrollToFirstError } from '@/utils/scroll'

const CARD = 'flex flex-col gap-4 rounded border border-line bg-surface p-4 sm:p-6'
const TEXTAREA =
  'min-h-32 w-full rounded border border-input bg-surface px-3 py-2 font-sans text-sm text-ink outline-none placeholder:text-muted focus-visible:border-action focus-visible:ring-[3px] focus-visible:ring-ring/20'

/** Đồng bộ SKU sau khi sửa sản phẩm: SKU mới → POST, SKU đổi → PATCH, SKU bị bỏ → tắt (BE không xoá hẳn) */
async function syncSkus(product: SellerProduct, rows: SkuRow[]) {
  const kept = new Set(rows.flatMap((row) => (row.id ? [row.id] : [])))
  const jobs = rows.map((row) => {
    const body = toSkuBody(row)
    if (!row.id) return sellerProductsApi.addSku(product.id, body)
    const before = product.skus.find((sku) => sku.id === row.id)
    const changed = !before || JSON.stringify(body) !== JSON.stringify(toSkuBody(toSkuRow(before)))
    // Ô giá gốc để trống: gửi null để BE bỏ giá gốc (không gửi thì BE giữ giá cũ)
    return changed ? sellerProductsApi.updateSku(row.id, { ...body, originalPrice: body.originalPrice ?? null }) : null
  })
  const removed = product.skus.filter((sku) => sku.isActive && !kept.has(sku.id)).map((sku) => sellerProductsApi.deleteSku(sku.id))
  await Promise.all([...jobs, ...removed])
}

const FORM_ID = 'seller-product-form'

/** Bấm lưu mà form còn lỗi: form dài nên đưa người dùng tới lỗi đầu tiên, kể cả khi nó nằm ngoài màn hình */
function ScrollToFirstError() {
  const { submitCount, isSubmitting, isValid } = useFormikContext<ProductFormValues>()
  const handled = useRef(0)
  useEffect(() => {
    if (isSubmitting || submitCount === handled.current) return
    handled.current = submitCount
    if (!isValid) scrollToFirstError(document.getElementById(FORM_ID))
  }, [submitCount, isSubmitting, isValid])
  return null
}

// /seller/products/new và /seller/products/:id/edit (FE-302). Sản phẩm mới luôn lưu ở DRAFT;
// "Save & publish" lưu xong thì bật ACTIVE luôn (BE kiểm tra đủ ảnh chính, SKU, danh mục lá).
export default function SellerProductFormPage() {
  const { t, i18n } = useTranslation('seller')
  // :id là slug (link mới) hoặc id cũ: BE cb3a736 nhận cả hai. Lưu / ẩn / xoá dùng product.id của sản phẩm đã tải
  const { id } = useParams()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const categories = useAsync(() => catalogApi.getCategories(), [])
  const productQuery = useAsync(() => (id ? sellerProductsApi.getProduct(id) : Promise.resolve(null)), [id])
  const product = productQuery.data ?? null
  const leaves = useMemo(() => leafCategories(categories.data ?? [], i18n.language), [categories.data, i18n.language])
  const validationSchema = useMemo(() => productSchemaFor(t), [t])
  // Nút nào được bấm (lưu nháp / lưu và bán) + khoá chống bấm 2 lần trước khi Formik kịp render nút disabled
  const intent = useRef<'save' | 'publish'>('save')
  const submitting = useRef(false)

  const submit = async (values: ProductFormValues, { setErrors }: FormikHelpers<ProductFormValues>) => {
    if (submitting.current) return
    submitting.current = true
    try {
      const body = toProductBody(values)
      let saved: SellerProduct
      if (product) {
        const { skus: _skus, ...fields } = body
        saved = await sellerProductsApi.updateProduct(product.id, fields)
        await syncSkus(product, values.skus)
      } else {
        saved = await sellerProductsApi.createProduct(body)
      }

      if (intent.current === 'publish' && saved.status !== 'ACTIVE') {
        try {
          await sellerProductsApi.setProductStatus(saved.id, 'ACTIVE')
        } catch {
          showToast({
            type: 'error',
            title: t('products.form.toastNotPublishedTitle'),
            message: t('products.form.toastNotPublishedMsg'),
          })
          navigate(ROUTES.sellerProducts, { replace: true })
          return
        }
      }
      showToast({
        type: 'success',
        title:
          intent.current === 'publish'
            ? t('products.form.toastPublished')
            : product
              ? t('products.form.toastSaved')
              : t('products.form.toastDraftSaved'),
        message: values.name.trim(),
      })
      navigate(ROUTES.sellerProducts, { replace: true })
    } catch (e) {
      submitting.current = false
      const error = toApiError(e)
      if (Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors)
      showToast({ type: 'error', title: t('products.form.toastSaveError'), message: error.message })
    }
  }

  if (productQuery.error) return <SectionError error={productQuery.error} onRetry={productQuery.reload} />
  if (id && !product) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="skeleton h-40 rounded" />
        ))}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <Link to={ROUTES.sellerProducts} className="inline-flex w-fit items-center gap-0.5 text-xs font-semibold text-muted hover:text-action">
          <Icon name="chevron_left" className="text-[18px]" />
          {t('products.form.backToProducts')}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="m-0 text-2xl font-semibold">{product ? t('products.form.editTitle') : t('products.form.addTitle')}</h1>
          {product && <ProductStatusBadge status={product.status} />}
        </div>
      </header>

      {isSampleData('sellerProducts') && <SampleDataNote subject="seller product" />}

      <Formik initialValues={product ? fromProduct(product) : EMPTY_PRODUCT} validationSchema={validationSchema} onSubmit={submit} enableReinitialize>
        {({ isSubmitting, values, errors, touched, submitForm }) => {
          const send = (next: 'save' | 'publish') => {
            intent.current = next
            void submitForm()
          }
          const categoryInvalid = Boolean(touched.categoryId && errors.categoryId)
          return (
            <Form id={FORM_ID} noValidate className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
              <ScrollToFirstError />
              <div className="flex min-w-0 flex-col gap-4">
                <section className={CARD} aria-labelledby="basic-h">
                  <h2 id="basic-h" className="m-0 text-base font-semibold">
                    {t('products.form.sectionBasic')}
                  </h2>
                  <FormField
                    name="name"
                    label={t('products.form.nameLabel')}
                    required
                    hint={t('products.form.nameHint', { count: values.name.length })}
                  />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                      <label htmlFor="field-categoryId" className="text-[13px] font-semibold text-ink">
                        {t('products.form.categoryLabel')} <span className="text-danger">*</span>
                      </label>
                      <Field as={NativeSelect} id="field-categoryId" name="categoryId" aria-invalid={categoryInvalid} disabled={!categories.data}>
                        <option value="">{categories.data ? t('products.form.chooseCategory') : t('products.form.loadingCategories')}</option>
                        {leaves.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </Field>
                      {categoryInvalid && <p className="m-0 text-xs font-medium text-danger">{errors.categoryId}</p>}
                    </div>
                    <FormField name="brand" label={t('products.form.brandLabel')} placeholder={t('products.form.brandPlaceholder')} />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="field-description" className="text-[13px] font-semibold text-ink">
                      {t('products.form.descriptionLabel')}
                    </label>
                    <Field
                      as="textarea"
                      id="field-description"
                      name="description"
                      className={TEXTAREA}
                      placeholder={t('products.form.descriptionPlaceholder')}
                    />
                  </div>
                </section>

                <section className={CARD} aria-labelledby="images-h">
                  <h2 id="images-h" className="m-0 text-base font-semibold">
                    {t('products.form.sectionImages')} <span className="text-danger">*</span>
                  </h2>
                  <ProductImagesField />
                </section>

                <section className={CARD} aria-labelledby="variants-h">
                  <h2 id="variants-h" className="m-0 text-base font-semibold">
                    {t('products.form.sectionVariants')} <span className="text-danger">*</span>
                  </h2>
                  <SkuFields />
                </section>
              </div>

              <aside className={cn(CARD, 'lg:sticky lg:top-4')} aria-label={t('products.form.publishAria')}>
                <h2 className="m-0 text-base font-semibold">{t('products.form.publishTitle')}</h2>
                <label className="flex cursor-pointer items-start gap-2 text-sm">
                  <Field type="checkbox" name="isAuctionEligible" className="mt-0.5 size-4 accent-[var(--color-action)]" />
                  <span>
                    <span className="font-semibold">{t('products.form.allowAuctions')}</span>
                    <span className="block text-xs text-muted">{t('products.form.allowAuctionsHint')}</span>
                  </span>
                </label>
                <p className="m-0 text-xs text-muted">
                  {product?.status === 'ACTIVE' ? t('products.form.liveHint') : t('products.form.draftHint')}
                </p>
                <div className="flex flex-col gap-2">
                  {product?.status !== 'ACTIVE' && (
                    <Button type="button" disabled={isSubmitting} onClick={() => send('publish')}>
                      {isSubmitting && intent.current === 'publish' ? t('products.form.publishing') : t('products.form.saveAndPublish')}
                    </Button>
                  )}
                  <Button type="button" variant={product?.status === 'ACTIVE' ? 'default' : 'secondary'} disabled={isSubmitting} onClick={() => send('save')}>
                    {isSubmitting && intent.current === 'save'
                      ? t('products.form.saving')
                      : product
                        ? t('products.form.saveChanges')
                        : t('products.form.saveAsDraft')}
                  </Button>
                  <Button asChild variant="ghost">
                    <Link to={ROUTES.sellerProducts}>{t('products.form.cancel')}</Link>
                  </Button>
                </div>
              </aside>
            </Form>
          )
        }}
      </Formik>

      {/* A7: file 3D / ảnh xoay 360° cho trang đấu giá. Chỉ khi sửa sản phẩm đã có, lưu riêng với form trên */}
      {product && (
        <div className="lg:max-w-[calc(100%-316px)]">
          <ProductMedia360Section key={product.id} product={product} />
        </div>
      )}
    </div>
  )
}
