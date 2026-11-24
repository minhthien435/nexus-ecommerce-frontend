import { lazy, Suspense, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { AuctionMedia360 } from '@/api/auction.api'
import { ImageLightbox } from '@/components/chat/ImageLightbox'
import Icon from '@/components/common/Icon'
import { cn } from '@/lib/utils'
import Turntable360Viewer from './Turntable360Viewer'

// model-viewer + three.js chỉ tải khi phiên có file 3D
const ModelViewer3D = lazy(() => import('./ModelViewer3D'))

/** Cần ít nhất bấy nhiêu ảnh mới xoay 360° được (ít hơn thì xem như gallery) */
const MIN_SPIN_FRAMES = 8

type Mode = '3d' | 'spin' | 'photos'

interface AuctionShowcase360Props {
  name: string
  /** Ảnh sản phẩm (đã có ảnh chính khi rỗng) */
  images: string[]
  media360: AuctionMedia360 | null | undefined
  /** Nhãn nổi góc trên trái (vd NEXUS VERIFIED) */
  badge?: ReactNode
}

// Khung xem sản phẩm ở trang phiên đấu giá (A7). Tự chọn cách xem tốt nhất mà sản phẩm có:
//   1. File 3D (.glb): xoay mọi hướng, phóng to (model-viewer)
//   2. Bộ ảnh chụp quanh sản phẩm (8 ảnh trở lên): kéo ngang để xoay 360°
//   3. Còn lại: ảnh thường + ảnh nhỏ bên dưới, bấm ảnh lớn để phóng to
// Có nhiều cách thì có nút chuyển. File 3D lỗi thì tự về cách 2 / 3.
export default function AuctionShowcase360({ name, images, media360, badge }: AuctionShowcase360Props) {
  const { t } = useTranslation('auction')
  const [modelFailed, setModelFailed] = useState(false)
  const has3d = Boolean(media360?.model3dUrl) && !modelFailed
  const spinFrames = media360?.spinImages ?? []
  const hasSpin = spinFrames.length >= MIN_SPIN_FRAMES
  const modes: Mode[] = [...(has3d ? (['3d'] as const) : []), ...(hasSpin ? (['spin'] as const) : []), 'photos']
  const [chosen, setChosen] = useState<Mode | null>(null)
  const mode = chosen && modes.includes(chosen) ? chosen : modes[0]
  const [photoIndex, setPhotoIndex] = useState(0)
  const [zoomOpen, setZoomOpen] = useState(false)
  const photo = images[photoIndex] ?? images[0]

  const MODE_LABEL: Record<Mode, { label: string; icon: string }> = {
    '3d': { label: t('showcase.modes.3d'), icon: 'view_in_ar' },
    spin: { label: t('showcase.modes.spin'), icon: '360' },
    photos: { label: t('showcase.modes.photos'), icon: 'photo_library' },
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-line bg-surface">
        {mode === '3d' && media360?.model3dUrl ? (
          <Suspense
            fallback={
              <div className="flex size-full items-center justify-center text-muted" role="status">
                <Icon name="progress_activity" className="animate-spin text-[32px]" />
              </div>
            }
          >
            <ModelViewer3D src={media360.model3dUrl} alt={name} poster={images[0]} onError={() => setModelFailed(true)} />
          </Suspense>
        ) : mode === 'spin' ? (
          <Turntable360Viewer frames={spinFrames} alt={name} />
        ) : (
          <button
            type="button"
            onClick={() => photo && setZoomOpen(true)}
            aria-label={t('showcase.zoomInAria', { name })}
            className="flex size-full cursor-zoom-in items-center justify-center border-0 bg-transparent p-0"
          >
            {photo ? (
              <img src={photo} alt={name} className="size-full object-contain p-4" />
            ) : (
              <Icon name="image" className="text-[48px] text-muted" />
            )}
          </button>
        )}

        {badge && <div className="pointer-events-none absolute top-3 left-3">{badge}</div>}

        {/* Gợi ý cách xem, nằm dưới khung */}
        {mode !== 'photos' && (
          <span className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1 rounded bg-ink/70 px-2 py-1 text-[11px] font-semibold text-white">
            <Icon name="touch_app" className="text-[14px]" />
            {mode === '3d' ? t('showcase.dragAndZoomHint') : t('showcase.dragHint')}
          </span>
        )}
      </div>

      {/* Chuyển cách xem: chỉ hiện khi có từ 2 cách trở lên */}
      {modes.length > 1 && (
        <div role="tablist" aria-label={t('showcase.viewTabListAria')} className="inline-flex rounded border border-line bg-surface p-0.5">
          {modes.map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setChosen(m)}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 rounded border-0 px-3 py-1.5 text-xs font-semibold transition-colors',
                mode === m ? 'bg-action text-white' : 'bg-transparent text-muted hover:text-ink',
              )}
            >
              <Icon name={MODE_LABEL[m].icon} className="text-[16px]" />
              {MODE_LABEL[m].label}
            </button>
          ))}
        </div>
      )}

      {mode === 'photos' && images.length > 1 && (
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {images.map((img, idx) => (
            <button
              key={`${img}-${idx}`}
              type="button"
              onClick={() => setPhotoIndex(idx)}
              aria-label={t('showcase.photoThumbAria', { index: idx + 1, total: images.length })}
              aria-current={photoIndex === idx ? 'true' : undefined}
              className={cn(
                'relative size-16 shrink-0 cursor-pointer overflow-hidden rounded-lg border-2 bg-surface p-0 transition-all',
                photoIndex === idx ? 'border-action ring-2 ring-action/20' : 'border-line opacity-70 hover:opacity-100',
              )}
            >
              <img src={img} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {photo && <ImageLightbox src={photo} alt={name} open={zoomOpen} onOpenChange={setZoomOpen} />}
    </div>
  )
}
