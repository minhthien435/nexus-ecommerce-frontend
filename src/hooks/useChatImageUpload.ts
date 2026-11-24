import { useCallback, useEffect, useRef, useState } from 'react'
import { mediaApi } from '@/api'
import { IMAGE_UPLOAD_ACCEPT, IMAGE_UPLOAD_MAX_BYTES, IMAGE_UPLOAD_TYPES, type ImageFolder } from '@/constants/media'
import { useToast } from '@/hooks/useToast'
import i18n from '@/i18n'
import { chatErrorText } from '@/utils/chatErrors'

export interface ChatImagePreview {
  /** Link công khai trên Supabase Storage */
  url: string
  /** Đường dẫn file trong bucket (bắt đầu bằng chat/ hoặc ai/) */
  key: string
  /** Kích thước file (bytes) */
  size: number
  /** MIME type chuẩn hoá từ BE (mimetype -> mimeType) */
  mimeType: string
  /** URL xem trước (blob: hoặc URL gốc) */
  previewUrl: string
  /** File gốc người dùng đã chọn */
  file?: File
}

export interface UseChatImageUploadResult {
  /** Mở hộp thoại chọn file ảnh */
  pick: () => void
  /** Thông tin ảnh đã upload sẵn sàng gửi, hoặc null nếu chưa chọn */
  preview: ChatImagePreview | null
  /** Đang trong quá trình tải ảnh lên server */
  uploading: boolean
  /** Câu báo lỗi nếu việc kiểm tra hoặc tải ảnh thất bại */
  error: string | null
  /** Xoá ảnh xem trước hiện tại và reset lỗi */
  clear: () => void
  /** Tải trực tiếp một đối tượng File ảnh */
  uploadFile: (file: File) => Promise<ChatImagePreview | null>
  /** Xử lý sự kiện paste ảnh (Ctrl + V) từ clipboard */
  handlePaste: (e: React.ClipboardEvent | ClipboardEvent) => boolean
  /** Xử lý sự kiện kéo thả file ảnh (drag & drop) */
  handleDrop: (e: React.DragEvent | DragEvent) => boolean
  /** Xử lý sự kiện dragover (để cho phép drop file) */
  handleDragOver: (e: React.DragEvent | DragEvent) => void
  /** Ref gắn vào thẻ <input type="file" /> nếu component tự render */
  fileInputRef: React.RefObject<HTMLInputElement | null>
}

function extractImageFile(dataTransfer: DataTransfer | null): File | null {
  if (!dataTransfer) return null
  if (dataTransfer.files && dataTransfer.files.length > 0) {
    for (let i = 0; i < dataTransfer.files.length; i++) {
      const file = dataTransfer.files[i]
      if (file.type.startsWith('image/')) return file
    }
  }
  if (dataTransfer.items && dataTransfer.items.length > 0) {
    for (let i = 0; i < dataTransfer.items.length; i++) {
      const item = dataTransfer.items[i]
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile()
        if (file) return file
      }
    }
  }
  return null
}

// Trợ lý AI (BE ai-assistant IMAGE_MIMES) không nhận GIF; chat 1-1 nhận đủ 4 loại như MediaService
const TYPES_BY_FOLDER: Record<'chat' | 'ai', readonly string[]> = {
  chat: IMAGE_UPLOAD_TYPES,
  ai: IMAGE_UPLOAD_TYPES.filter((type) => type !== 'image/gif'),
}
// Câu báo ảnh không hợp lệ: chat.json → upload.invalidChat / invalidAi
const invalidImageMessage = (folder: 'chat' | 'ai') => i18n.t(folder === 'chat' ? 'upload.invalidChat' : 'upload.invalidAi', { ns: 'chat' })

/**
 * Hook quản lý việc chọn, kéo thả, dán (paste) và tải ảnh lên server cho Chat / AI Assistant.
 * @param folder Thư mục lưu trữ: 'chat' hoặc 'ai'
 */
export function useChatImageUpload(folder: 'chat' | 'ai'): UseChatImageUploadResult {
  const { showToast } = useToast()
  const [preview, setPreview] = useState<ChatImagePreview | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // Giải phóng blob URL khi preview thay đổi hoặc unmount
  useEffect(() => {
    return () => {
      if (preview?.previewUrl && preview.previewUrl.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(preview.previewUrl)
        } catch {
          // ignore
        }
      }
    }
  }, [preview])

  const clear = useCallback(() => {
    if (preview?.previewUrl && preview.previewUrl.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(preview.previewUrl)
      } catch {
        // ignore
      }
    }
    setPreview(null)
    setError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [preview])

  const uploadFile = useCallback(
    async (file: File): Promise<ChatImagePreview | null> => {
      // 1. Kiểm tra định dạng và kích thước: JPG / PNG / WEBP / GIF, tối đa 5MB
      const isValidType = TYPES_BY_FOLDER[folder].includes(file.type)
      const isValidSize = file.size <= IMAGE_UPLOAD_MAX_BYTES

      if (!isValidType || !isValidSize) {
        setError(invalidImageMessage(folder))
        showToast({
          type: 'error',
          title: i18n.t('upload.invalidTitle', { ns: 'chat' }),
          message: invalidImageMessage(folder),
        })
        return null
      }

      setError(null)
      setUploading(true)
      const blobUrl = URL.createObjectURL(file)

      try {
        // 2. Gọi API POST /media/upload với folder tương ứng
        const uploaded = await mediaApi.uploadImage(file, folder as ImageFolder)

        // 3. Chuẩn hoá mimetype của BE thành mimeType cho ChatImage
        const imageResult: ChatImagePreview = {
          url: uploaded.url,
          key: uploaded.key,
          size: uploaded.size,
          mimeType: uploaded.mimetype,
          previewUrl: blobUrl,
          file,
        }

        setPreview(imageResult)
        return imageResult
      } catch (err) {
        URL.revokeObjectURL(blobUrl)
        const msg = chatErrorText(err) || i18n.t('upload.failed', { ns: 'chat' })
        setError(msg)
        showToast({
          type: 'error',
          title: i18n.t('upload.failed', { ns: 'chat' }),
          message: msg,
        })
        return null
      } finally {
        setUploading(false)
      }
    },
    [folder, showToast],
  )

  const pick = useCallback(() => {
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
      fileInputRef.current.click()
      return
    }

    const input = document.createElement('input')
    input.type = 'file'
    input.accept = folder === 'ai' ? TYPES_BY_FOLDER.ai.join(',') : IMAGE_UPLOAD_ACCEPT
    input.style.display = 'none'
    input.onchange = () => {
      const file = input.files?.[0]
      if (file) {
        void uploadFile(file)
      }
      input.remove()
    }
    document.body.appendChild(input)
    input.click()
  }, [folder, uploadFile])

  const handlePaste = useCallback(
    (e: React.ClipboardEvent | ClipboardEvent): boolean => {
      const clipboardData = 'clipboardData' in e ? e.clipboardData : null
      const file = extractImageFile(clipboardData)
      if (file) {
        e.preventDefault()
        void uploadFile(file)
        return true
      }
      return false
    },
    [uploadFile],
  )

  const handleDrop = useCallback(
    (e: React.DragEvent | DragEvent): boolean => {
      const dataTransfer = 'dataTransfer' in e ? e.dataTransfer : null
      const file = extractImageFile(dataTransfer)
      if (file) {
        e.preventDefault()
        if ('stopPropagation' in e) e.stopPropagation()
        void uploadFile(file)
        return true
      }
      return false
    },
    [uploadFile],
  )

  const handleDragOver = useCallback((e: React.DragEvent | DragEvent) => {
    const dataTransfer = 'dataTransfer' in e ? e.dataTransfer : null
    if (dataTransfer?.types?.includes('Files')) {
      e.preventDefault()
    }
  }, [])

  return {
    pick,
    preview,
    uploading,
    error,
    clear,
    uploadFile,
    handlePaste,
    handleDrop,
    handleDragOver,
    fileInputRef,
  }
}

