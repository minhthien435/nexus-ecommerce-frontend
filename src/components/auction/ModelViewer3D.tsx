import { useEffect, useRef, useState } from 'react'
import Icon from '@/components/common/Icon'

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
  const [libraryReady, setLibraryReady] = useState(false)
  const [modelLoaded, setModelLoaded] = useState(false)
  const viewerRef = useRef<HTMLElement>(null)
  const onErrorRef = useRef(onError)
  useEffect(() => {
    onErrorRef.current = onError
  }, [onError])

  useEffect(() => {
    let active = true
    import('@google/model-viewer')
      .then(() => active && setLibraryReady(true))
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
          <span className="text-xs">Loading 3D model…</span>
        </div>
      )}
    </div>
  )
}
