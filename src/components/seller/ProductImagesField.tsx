import { useState } from 'react'
import { useFormikContext } from 'formik'
import { useTranslation } from 'react-i18next'
import Icon from '@/components/common/Icon'
import ImageDropzone from '@/components/common/ImageDropzone'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { MAX_PRODUCT_IMAGES } from '@/constants/seller'
import { cn } from '@/lib/utils'
import { isImageLink } from '@/utils/imageLink'
import type { ProductFormValues } from './productForm'

// Ảnh sản phẩm: kéo thả / chọn file (tải lên BE, nhận link) hoặc dán link, xem trước, chọn ảnh chính, xoá.
// Thứ tự trong danh sách = sortOrder gửi BE.
export default function ProductImagesField() {
  const { t } = useTranslation('seller')
  const { values, errors, touched, setFieldValue, setFieldTouched, setValues } = useFormikContext<ProductFormValues>()
  const [draft, setDraft] = useState('')
  const [draftErrorKey, setDraftErrorKey] = useState<string | null>(null)
  const full = values.images.length >= MAX_PRODUCT_IMAGES
  // Lỗi chung của danh sách (thiếu ảnh) hoặc lỗi của từng ảnh (link sai)
  const imageErrors = Array.isArray(errors.images) ? errors.images : []
  const itemError = imageErrors.map((e, i) => (e && typeof e === 'object' ? t('products.imagesField.imageErrorItem', { index: i + 1, message: e.url }) : null)).find(Boolean)
  const listError = touched.images ? (typeof errors.images === 'string' ? errors.images : itemError) : null

  const add = () => {
    const url = draft.trim()
    if (!isImageLink(url)) return setDraftErrorKey('products.validation.imageLinkInvalid')
    if (values.images.some((image) => image.url === url)) return setDraftErrorKey('products.imagesField.alreadyAdded')
    setFieldValue('images', [...values.images, { url }])
    setFieldTouched('images', true, false)
    setDraft('')
    setDraftErrorKey(null)
  }

  // Ảnh tải lên xong: thêm vào cuối danh sách. Thả nhiều ảnh thì gọi liên tiếp, nên cập nhật theo giá trị trước đó
  const addUploaded = (url: string) => {
    void setValues((prev) => (prev.images.some((image) => image.url === url) ? prev : { ...prev, images: [...prev.images, { url }] }))
    setFieldTouched('images', true, false)
  }

  const remove = (index: number) => {
    setFieldValue('images', values.images.filter((_, i) => i !== index))
    // Giữ đúng ảnh chính khi xoá ảnh đứng trước nó; xoá chính ảnh chính thì ảnh đầu tiên thành ảnh chính
    if (index < values.primaryImage) setFieldValue('primaryImage', values.primaryImage - 1)
    else if (index === values.primaryImage) setFieldValue('primaryImage', 0)
    setFieldTouched('images', true)
  }

  return (
    <div className="flex flex-col gap-3">
      <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-5">
        {values.images.map((image, i) => {
          const primary = i === values.primaryImage
          return (
            <li key={image.url} className={cn('relative flex flex-col overflow-hidden rounded border bg-white', primary ? 'border-action ring-2 ring-brand-tint' : 'border-line')}>
              <img
                src={image.url}
                alt={t('products.imagesField.imageAlt', { index: i + 1 })}
                className="aspect-square w-full object-contain p-2"
                onError={(e) => {
                  if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
                }}
              />
              <div className="flex items-center justify-between gap-1 border-t border-line px-2 py-1.5">
                {primary ? (
                  <span className="text-[11px] font-bold text-action">{t('products.imagesField.mainImage')}</span>
                ) : (
                  <button type="button" onClick={() => setFieldValue('primaryImage', i)} className="cursor-pointer text-[11px] font-semibold text-muted hover:text-action">
                    {t('products.imagesField.setAsMain')}
                  </button>
                )}
                <button type="button" onClick={() => remove(i)} aria-label={t('products.imagesField.removeImageAria', { index: i + 1 })} className="cursor-pointer text-muted hover:text-danger">
                  <Icon name="delete" className="text-[18px]" />
                </button>
              </div>
            </li>
          )
        })}
        {values.images.length === 0 && (
          <li className="col-span-full flex items-center gap-2 rounded border border-dashed border-line px-4 py-6 text-sm text-muted">
            <Icon name="image" className="text-[22px]" />
            {t('products.imagesField.empty')}
          </li>
        )}
      </ul>

      {!full && <ImageDropzone multiple maxFiles={MAX_PRODUCT_IMAGES - values.images.length} onUploaded={addUploaded} />}

      {!full && (
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted">{t('products.imagesField.orPasteLink')}</span>
          <div className="flex gap-2">
            <Input
              type="url"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value)
                setDraftErrorKey(null)
              }}
              onKeyDown={(e) => {
                // Enter trong ô này thêm ảnh, không gửi cả form
                if (e.key === 'Enter') {
                  e.preventDefault()
                  add()
                }
              }}
              placeholder={t('products.imagesField.linkPlaceholder')}
              aria-label={t('products.imagesField.linkAria')}
              aria-invalid={Boolean(draftErrorKey)}
            />
            <Button type="button" variant="secondary" onClick={add} disabled={!draft.trim()}>
              {t('products.imagesField.addImage')}
            </Button>
          </div>
          {draftErrorKey && <p className="m-0 text-xs font-medium text-danger">{t(draftErrorKey as never)}</p>}
        </div>
      )}
      <p className="m-0 text-xs text-muted">
        {t('products.imagesField.counter', { current: values.images.length, max: MAX_PRODUCT_IMAGES })}
      </p>
      {listError && <p className="m-0 text-xs font-medium text-danger">{listError}</p>}
    </div>
  )
}
