import { useTranslation } from 'react-i18next'
import { useRef, useState, type DragEvent } from 'react'
import { mediaApi, toApiError } from '@/api'
import Icon from '@/components/common/Icon'
import { IMAGE_UPLOAD_ACCEPT, IMAGE_UPLOAD_MAX_BYTES, type ImageFolder } from '@/constants/media'
import { cn } from '@/lib/utils'
import { checkImageFile as checkFile, formatMb, isUploadUnavailable } from '@/utils/imageFile'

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

// Ô kéo thả / bấm để chọn ảnh (góp ý mentor). Tải từng ảnh lên BE rồi trả link qua onUploaded.
// BE chưa có API upload thì báo dán link tạm, không hiện lỗi kỹ thuật.
export default function ImageDropzone({ onUploaded, onUnavailable, folder = 'products', multiple = false, maxFiles = 1, disabled = false, compact = false, className }: ImageDropzoneProps) {
  const { t } = useTranslation()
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
    setError(problems[0] ?? (list.length > files.length ? t('image.onlyMore', { count: files.length }) : null))
    for (const [i, file] of ok.entries()) {
      setUploading(ok.length - i)
      try {
        const { url } = await mediaApi.uploadImage(file, folder)
        onUploaded(url)
      } catch (e) {
        // BE chưa làm API upload (404 / Coming soon): dừng cả lượt, nhắc dán link
        if (isUploadUnavailable(e)) {
          setError(t('image.filesUnavailable'))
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
          {busy
            ? uploading > 1
              ? t('image.uploadingMany', { count: uploading })
              : t('image.uploading')
            : t(multiple ? 'image.dropMany' : compact ? 'image.dropCompact' : 'image.dropOne')}
        </span>
        {!compact && <span className="text-xs text-muted">{t('image.formats', { size: formatMb(IMAGE_UPLOAD_MAX_BYTES) })}</span>}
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
