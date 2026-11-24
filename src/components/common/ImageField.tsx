import { useTranslation } from 'react-i18next'
import { useRef, useState } from 'react'
import { useField } from 'formik'
import Icon from '@/components/common/Icon'
import ImageDropzone from '@/components/common/ImageDropzone'
import { Input } from '@/components/ui/input'
import type { ImageFolder } from '@/constants/media'
import { cn } from '@/lib/utils'

interface ImageFieldProps {
  /** Field Formik giữ link ảnh (chuỗi, rỗng = chưa có ảnh) */
  name: string
  label: string
  /** square: logo; round: ảnh đại diện; wide: ảnh bìa 3:1 */
  shape?: 'square' | 'round' | 'wide'
  /** Thư mục lưu trên BE (mặc định shops: logo / bìa shop) */
  folder?: ImageFolder
  /** Ảnh hiện khi chưa có ảnh hoặc link hỏng, ví dụ bìa mặc định. Chỉ để xem, không gán vào field */
  fallbackSrc?: string
  hint?: string
}

// 1 ảnh trong form (logo / bìa shop): xem trước, kéo thả để tải lên, xoá, hoặc dán link (giữ cho tới khi BE có API upload).
// Field chỉ giữ link; ảnh mặc định chỉ hiện ở khung xem trước.
export default function ImageField({ name, label, shape = 'square', folder = 'shops', fallbackSrc, hint }: ImageFieldProps) {
  const { t } = useTranslation()
  const [field, meta, helpers] = useField<string>(name)
  const [broken, setBroken] = useState<string | null>(null)
  // Mở ô dán link vì BE chưa nhận file: focus ngay khi ô đó vừa gắn vào trang
  const focusLink = useRef(false)
  // Đã có link (không phải ảnh tải lên bản mock) thì mở sẵn ô link để thấy và sửa được
  const [pasting, setPasting] = useState(() => Boolean(field.value) && !field.value.startsWith('data:'))
  const value = field.value?.trim() ?? ''
  const invalid = Boolean(meta.touched && meta.error)
  const id = `field-${name}`
  const showValue = Boolean(value) && broken !== value
  const preview = showValue ? value : fallbackSrc
  // Link data: (ảnh tải lên ở chế độ mock) quá dài để hiện trong ô dán link
  const linkText = value.startsWith('data:') ? '' : (field.value ?? '')

  const set = (url: string) => {
    void helpers.setValue(url)
    void helpers.setTouched(true, true)
  }

  return (
    <div className="flex flex-col gap-2">
      <span id={`${id}-label`} className="text-[13px] font-semibold text-ink">
        {label}
      </span>
      <div className={cn('flex gap-3', shape === 'wide' ? 'flex-col' : 'items-start')}>
        <div
          className={cn(
            'relative shrink-0 overflow-hidden rounded border border-line bg-canvas',
            shape === 'wide' ? 'aspect-[3/1] w-full' : shape === 'round' ? 'size-24 rounded-full' : 'size-24',
          )}
        >
          {preview ? (
            <img
              src={preview}
              alt=""
              className="size-full object-cover"
              onError={() => {
                if (showValue) setBroken(value)
              }}
            />
          ) : (
            <div className="flex size-full items-center justify-center text-muted">
              <Icon name="image" className="text-[28px]" />
            </div>
          )}
          {!showValue && fallbackSrc && (
            <span className="absolute left-2 top-2 rounded bg-black/55 px-1.5 py-0.5 text-[11px] font-semibold text-white">{t('image.defaultBadge')}</span>
          )}
          {value && (
            <button
              type="button"
              onClick={() => set('')}
              aria-label={t('image.removeLabel', { label: label.toLowerCase() })}
              className="absolute right-1.5 top-1.5 flex size-7 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/70"
            >
              <Icon name="close" className="text-[16px]" />
            </button>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <ImageDropzone
            compact
            folder={folder}
            onUploaded={set}
            onUnavailable={() => {
              focusLink.current = true
              setPasting(true)
            }}
          />
          {pasting ? (
            <Input
              ref={(el) => {
                if (el && focusLink.current) {
                  focusLink.current = false
                  el.focus()
                }
              }}
              id={id}
              type="url"
              inputMode="url"
              maxLength={2048}
              placeholder={t('image.linkPlaceholder')}
              aria-labelledby={`${id}-label`}
              aria-invalid={invalid}
              aria-describedby={invalid ? `${id}-error` : undefined}
              value={linkText}
              onChange={(e) => void helpers.setValue(e.target.value)}
              onBlur={() => void helpers.setTouched(true, true)}
            />
          ) : (
            <button type="button" onClick={() => setPasting(true)} className="cursor-pointer self-start text-xs font-semibold text-action hover:underline">
              {t('image.pasteLink')}
            </button>
          )}
          {hint && !invalid && <p className="m-0 text-xs text-muted">{hint}</p>}
          {invalid && (
            <p id={`${id}-error`} className="m-0 text-xs font-medium text-danger">
              {meta.error}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
