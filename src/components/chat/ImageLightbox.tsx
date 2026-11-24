import { useTranslation } from 'react-i18next'
import { Dialog as DialogPrimitive } from 'radix-ui'
import Icon from '@/components/common/Icon'

export interface ImageLightboxProps {
  /** Đường dẫn hình ảnh cần xem chi tiết */
  src: string
  /** Chú thích hình ảnh cho khả năng tiếp cận */
  alt?: string
  /** Trạng thái hiển thị lightbox */
  open: boolean
  /** Callback thay đổi trạng thái đóng/mở */
  onOpenChange: (open: boolean) => void
}

/**
 * Component hiển thị ảnh phóng to toàn màn hình (lightbox) cho chat.
 * Tự động đóng khi nhấn phím Esc hoặc bấm ra ngoài nền (overlay).
 */
export function ImageLightbox({ src, alt, open, onOpenChange }: ImageLightboxProps) {
  const { t } = useTranslation()
  if (!src) return null

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          data-slot="lightbox-overlay"
          className="fixed inset-0 z-50 animate-fade-in bg-black/85 backdrop-blur-xs"
        />
        <DialogPrimitive.Content
          data-slot="lightbox-content"
          aria-describedby={undefined}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 outline-none"
        >
          <DialogPrimitive.Title className="sr-only">
            {alt || t('lightbox.preview', { ns: 'chat' })}
          </DialogPrimitive.Title>

          <div
            className="relative flex max-h-full max-w-full items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={src}
              alt={alt || t('lightbox.preview', { ns: 'chat' })}
              className="max-h-[90dvh] max-w-[95vw] rounded object-contain shadow-2xl select-none"
            />
            <DialogPrimitive.Close
              aria-label={t('actions.close')}
              className="absolute -top-3 -right-3 sm:top-2 sm:right-2 flex size-9 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-xs transition-colors hover:bg-black/90 cursor-pointer"
            >
              <Icon name="close" className="text-[20px]" />
            </DialogPrimitive.Close>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

export default ImageLightbox
