import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from '@/components/common/Icon'

/**
 * Bộ giải nén cho file .glb nén EXT_meshopt_compression (file 3D tối ưu dung lượng hay dùng). model-viewer 4.4 có sẵn
 * Draco / KTX2 nhưng meshopt CHỈ bật khi khai báo meshoptDecoderLocation; thiếu thì file nén meshopt báo lỗi và
 * khung xem tự về ảnh 2D. model-viewer nạp file này bằng thẻ <script> thường nên phải là bản build không phải ES module.
 */
const MESHOPT_DECODER_URL = 'https://cdn.jsdelivr.net/npm/meshoptimizer@0.21.0/meshopt_decoder.js'

type DecoderConfig = { meshoptDecoderLocation?: string }

// Khai báo trước khi tải thư viện (model-viewer đọc self.ModelViewerElement) và sau khi tải (setter tĩnh của element)
function configureModelViewerDecoders() {
  const win = globalThis as typeof globalThis & { ModelViewerElement?: DecoderConfig }
  win.ModelViewerElement = win.ModelViewerElement ?? {}
  if (!win.ModelViewerElement.meshoptDecoderLocation) win.ModelViewerElement.meshoptDecoderLocation = MESHOPT_DECODER_URL
  const element = customElements.get('model-viewer') as (CustomElementConstructor & DecoderConfig) | undefined
  if (element && !element.meshoptDecoderLocation) element.meshoptDecoderLocation = MESHOPT_DECODER_URL
}

interface ModelViewer3DProps {
  src: string
  alt: string
  poster?: string
  /** File không tải / không đọc được: nơi dùng chuyển sang xem ảnh */
  onError: () => void
}

// Xem mô hình 3D .glb bằng @google/model-viewer (Web Component, chạy được với React 19).
// Thư viện (kèm three.js) khá nặng nên chỉ tải khi trang thật sự có file 3D, không nằm trong bundle chính.
// Kéo để xoay mọi hướng, cuộn / chụm 2 ngón để phóng to, tự xoay chậm khi đứng yên.
export default function ModelViewer3D({ src, alt, poster, onError }: ModelViewer3DProps) {
  const { t } = useTranslation('auction')
  const [libraryReady, setLibraryReady] = useState(false)
  const [modelLoaded, setModelLoaded] = useState(false)
  const viewerRef = useRef<HTMLElement>(null)
  const onErrorRef = useRef(onError)
  useEffect(() => {
    onErrorRef.current = onError
  }, [onError])

  useEffect(() => {
    let active = true
    configureModelViewerDecoders()
    import('@google/model-viewer')
      .then(() => {
        configureModelViewerDecoders()
        if (active) setLibraryReady(true)
      })
      .catch((error: unknown) => {
        console.warn('[auction] Could not load the 3D viewer', error)
        if (active) onErrorRef.current()
      })
    return () => {
      active = false
    }
  }, [])

  // model-viewer báo kết quả tải file bằng sự kiện DOM "load" / "error"
  useEffect(() => {
    const viewer = viewerRef.current
    if (!libraryReady || !viewer) return
    const handleLoad = () => setModelLoaded(true)
    const handleError = (event: Event) => {
      console.warn('[auction] Could not load the 3D model', src, event)
      onErrorRef.current()
    }
    viewer.addEventListener('load', handleLoad)
    viewer.addEventListener('error', handleError)
    return () => {
      viewer.removeEventListener('load', handleLoad)
      viewer.removeEventListener('error', handleError)
    }
  }, [libraryReady, src])

  return (
    <div className="relative size-full">
      {libraryReady && (
        <model-viewer
          ref={viewerRef}
          src={src}
          alt={alt}
          poster={poster}
          camera-controls=""
          auto-rotate=""
          auto-rotate-delay="1500"
          rotation-per-second="20deg"
          shadow-intensity="1"
          touch-action="pan-y"
          interaction-prompt="none"
          className="block size-full"
          style={{ backgroundColor: 'transparent' }}
        />
      )}
      {!modelLoaded && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted" role="status">
          <Icon name="progress_activity" className="animate-spin text-[32px]" />
          <span className="text-xs">{t('showcase.loading3d')}</span>
        </div>
      )}
    </div>
  )
}
