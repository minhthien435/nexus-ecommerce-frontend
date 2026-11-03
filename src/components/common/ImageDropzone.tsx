import { useRef, useState, type DragEvent } from 'react'
import { isComingSoon, isApiError, mediaApi, toApiError } from '@/api'
import Icon from '@/components/common/Icon'
import { IMAGE_UPLOAD_ACCEPT, IMAGE_UPLOAD_MAX_BYTES, IMAGE_UPLOAD_TYPES, type ImageFolder } from '@/constants/media'
import { cn } from '@/lib/utils'

interface ImageDropzoneProps {
  /** Mỗi ảnh tải lên xong gọi 1 lần với link BE trả */
  onUploaded: (url: string) => void
  /** BE chưa có API upload: chỗ dùng mở sẵn ô dán link */
  onUnavailable?: () => void
  /** Thư mục lưu trên BE: products (mặc định) hoặc shops */
  folder?: ImageFolder
  /** Cho chọn / thả nhiều ảnh một lúc (ảnh sản phẩm) */
  multiple?: boolean
  /** Số ảnh còn nhận thêm; thả nhiều hơn thì chỉ lấy bấy nhiêu ảnh đầu */
  maxFiles?: number
  disabled?: boolean
  /** Khung thấp hơn, dùng trong ô logo / bìa */
  compact?: boolean
  className?: string
}

const formatMb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`

// Lỗi của 1 file trước khi gửi (sai định dạng, quá nặng); null = gửi được
function checkFile(file: File): string | null {
  if (!(IMAGE_UPLOAD_TYPES as readonly string[]).includes(file.type)) return `${file.name}: only JPG, PNG, WebP or GIF images.`
  if (file.size > IMAGE_UPLOAD_MAX_BYTES) return `${file.name} is ${formatMb(file.size)}. The limit is ${formatMb(IMAGE_UPLOAD_MAX_BYTES)}.`
  return null
}

// Ô kéo thả / bấm để chọn ảnh (góp ý mentor). Tải từng ảnh lên BE rồi trả link qua onUploaded.
// BE chưa có API upload thì báo dán link tạm, không hiện lỗi kỹ thuật.
export default function ImageDropzone({ onUploaded, onUnavailable, folder = 'products', multiple = false, maxFiles = 1, disabled = false, compact = false, className }: ImageDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const busy = uploading > 0
  const off = disabled || busy

  const handleFiles = async (list: FileList | null) => {
    if (!list?.length || off) return
    const files = [...list].slice(0, multiple ? Math.max(0, maxFiles) : 1)
    const problems = files.map(checkFile).filter(Boolean) as string[]
    const ok = files.filter((file) => !checkFile(file))
    setError(problems[0] ?? (list.length > files.length ? `Only ${files.length} more image${files.length === 1 ? '' : 's'} can be added.` : null))
    for (const [i, file] of ok.entries()) {
      setUploading(ok.length - i)
      try {
        const { url } = await mediaApi.uploadImage(file, folder)
        onUploaded(url)
      } catch (e) {
        // BE chưa làm API upload (404 / Coming soon): dừng cả lượt, nhắc dán link
        if (isComingSoon(e) || (isApiError(e) && e.statusCode === 404)) {
          setError('Uploading files is not available yet. Paste an image link below for now.')
          onUnavailable?.()
          break
        }
        setError(`${file.name}: ${toApiError(e).message}`)
      }
    }
    setUploading(0)
  }

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    setDragging(false)
    void handleFiles(event.dataTransfer.files)
  }

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <label
        onDragOver={(e) => {
          e.preventDefault()
          if (!off) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        aria-disabled={off}
        className={cn(
          'flex flex-col items-center justify-center gap-1 rounded border-2 border-dashed px-4 text-center transition-colors',
          compact ? 'py-3' : 'py-6',
          off ? 'cursor-not-allowed border-line opacity-70' : 'cursor-pointer',
          dragging ? 'border-action bg-brand-tint' : !off && 'border-line hover:border-action',
        )}
      >
        <Icon name={busy ? 'autorenew' : 'add_photo_alternate'} className={cn('text-action', compact ? 'text-[24px]' : 'text-[32px]', busy && 'animate-spin')} />
        <span className="text-sm font-semibold">
          {busy ? `Uploading${uploading > 1 ? ` ${uploading} images` : ''}…` : multiple ? 'Drop images here or click to choose' : compact ? 'Drop or choose an image' : 'Drop an image here or click to choose'}
        </span>
        {!compact && <span className="text-xs text-muted">JPG, PNG, WebP or GIF, up to {formatMb(IMAGE_UPLOAD_MAX_BYTES)}</span>}
        <input
          ref={inputRef}
          type="file"
          accept={IMAGE_UPLOAD_ACCEPT}
          multiple={multiple}
          disabled={off}
          className="sr-only"
          onChange={(e) => {
            void handleFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </label>
      {error && (
        <p role="alert" className="m-0 text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
