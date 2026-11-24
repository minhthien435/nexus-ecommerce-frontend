import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from '@/components/common/Icon'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { cn } from '@/lib/utils'

interface Turntable360ViewerProps {
  /** Ảnh chụp quanh sản phẩm theo thứ tự góc (8 ảnh trở lên) */
  frames: string[]
  alt: string
}

const AUTO_SPIN_MS = 120

// Xoay sản phẩm 360° từ bộ ảnh chụp quanh nó (không cần file 3D). Kéo ngang (chuột hoặc ngón tay) để đổi góc,
// phím ← → cũng xoay được. Tải trước mọi ảnh (thanh %) để lúc kéo không nhấp nháy. Có nút tự xoay
// (mặc định tắt nếu người dùng bật giảm chuyển động).
export default function Turntable360Viewer({ frames, alt }: Turntable360ViewerProps) {
  const { t } = useTranslation('auction')
  const total = frames.length
  const reduceMotion = usePrefersReducedMotion()
  const [frame, setFrame] = useState(0)
  const [loaded, setLoaded] = useState(0)
  const [autoSpin, setAutoSpin] = useState(true)
  const [dragging, setDragging] = useState(false)
  const drag = useRef<{ startX: number; startFrame: number; pxPerFrame: number } | null>(null)
  const spinning = autoSpin && !reduceMotion && !dragging && loaded >= total

  // Tải trước tất cả ảnh
  useEffect(() => {
    let active = true
    const images = frames.map((url) => {
      const img = new Image()
      const done = () => active && setLoaded((n) => n + 1)
      img.onload = done
      img.onerror = done
      img.src = url
      return img
    })
    return () => {
      active = false
      images.forEach((img) => {
        img.onload = null
        img.onerror = null
      })
    }
  }, [frames])

  useEffect(() => {
    if (!spinning) return
    const timer = window.setInterval(() => setFrame((f) => (f + 1) % total), AUTO_SPIN_MS)
    return () => window.clearInterval(timer)
  }, [spinning, total])

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    // Kéo hết bề ngang khung ≈ 1,5 vòng
    const pxPerFrame = Math.max(3, event.currentTarget.clientWidth / (total * 1.5))
    drag.current = { startX: event.clientX, startFrame: frame, pxPerFrame }
    setDragging(true)
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return
    const delta = Math.round((event.clientX - drag.current.startX) / drag.current.pxPerFrame)
    setFrame((((drag.current.startFrame - delta) % total) + total) % total)
  }
  const endDrag = () => {
    drag.current = null
    setDragging(false)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    setAutoSpin(false)
    setFrame((f) => (f + (event.key === 'ArrowRight' ? 1 : -1) + total) % total)
  }

  const angle = Math.round((frame / total) * 360)
  const progress = Math.round((loaded / total) * 100)

  return (
    <div className="relative size-full">
      <div
        role="slider"
        tabIndex={0}
        aria-label={t('showcase.turntableAria', { alt })}
        aria-valuemin={0}
        aria-valuemax={359}
        aria-valuenow={angle}
        aria-valuetext={t('showcase.angleValueText', { angle })}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={onKeyDown}
        className={cn(
          'size-full touch-pan-y select-none outline-none focus-visible:ring-2 focus-visible:ring-action/40',
          dragging ? 'cursor-grabbing' : 'cursor-grab',
        )}
      >
        <img src={frames[frame]} alt={alt} draggable={false} className="pointer-events-none size-full object-contain p-4" />
      </div>

      {loaded < total && (
        <div className="absolute inset-x-6 bottom-4 flex flex-col gap-1" role="status">
          <span className="text-center text-xs text-muted">{t('showcase.loading360', { progress })}</span>
          <span className="h-1 overflow-hidden rounded-full bg-line">
            <span className="block h-full bg-action transition-[width]" style={{ width: `${progress}%` }} />
          </span>
        </div>
      )}

      <div className="absolute right-3 bottom-3 flex items-center gap-2">
        <span className="rounded bg-ink/70 px-2 py-1 text-[11px] font-semibold text-white tabular-nums">{angle}°</span>
        {!reduceMotion && (
          <button
            type="button"
            onClick={() => setAutoSpin((on) => !on)}
            aria-pressed={autoSpin}
            aria-label={autoSpin ? t('showcase.stopTurning') : t('showcase.turnAutomatically')}
            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-ink shadow-sm hover:text-action"
          >
            <Icon name={autoSpin ? 'pause' : 'autorenew'} className="text-[18px]" />
          </button>
        )}
      </div>
    </div>
  )
}
