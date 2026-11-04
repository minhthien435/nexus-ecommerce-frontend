import { useRef, useState, type ReactNode } from 'react'
import { mediaApi, toApiError } from '@/api'
import Icon from '@/components/common/Icon'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { IMAGE_UPLOAD_ACCEPT, type ImageFolder } from '@/constants/media'
import { useToast } from '@/hooks/useToast'
import { checkImageFile, isUploadUnavailable } from '@/utils/imageFile'

interface ImageMenuProps {
  /** Tên ảnh trong các câu: "photo", "logo", "cover" → View photo, Upload new logo, Remove cover… */
  noun: string
  /** Tiêu đề khung xem ảnh lớn (tên người / tên shop) */
  title: string
  /** Ảnh đang lưu; null = chưa có (ẩn View / Remove) */
  imageUrl: string | null
  /** Thư mục lưu trên BE */
  folder: ImageFolder
  /** Lưu link mới (null = xoá) lên BE, rồi cập nhật dữ liệu ở chỗ gọi. Lỗi thì ném ra để hiện thông báo */
  onSave: (url: string | null) => Promise<void>
  /** aria-label và class của nút mở menu */
  triggerLabel: string
  triggerClassName?: string
  align?: 'start' | 'center' | 'end'
  /** Nội dung nút mở menu; busy = đang tải ảnh lên / đang lưu */
  children: (busy: boolean) => ReactNode
}

const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)

// Ảnh bấm được như Facebook: bấm mở menu View / Upload new / Remove. Chọn ảnh thì tải lên (POST /media/upload) rồi gọi
// onSave 1 lần với link mới; Remove gọi onSave(null). Dùng cho ảnh đại diện, logo và bìa shop.
export default function ImageMenu({ noun, title, imageUrl, folder, onSave, triggerLabel, triggerClassName, align = 'start', children }: ImageMenuProps) {
  const { showToast } = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [viewing, setViewing] = useState(false)

  const run = async (task: () => Promise<void>, done: string, failed: string) => {
    setBusy(true)
    try {
      await task()
      showToast({ type: 'success', title: done })
    } catch (e) {
      showToast({
        type: 'error',
        title: failed,
        message: isUploadUnavailable(e) ? 'Uploading images is not available yet. Paste an image link instead.' : toApiError(e).message,
      })
    } finally {
      setBusy(false)
    }
  }

  const upload = (file: File | undefined) => {
    if (!file || busy) return
    const problem = checkImageFile(file)
    if (problem) return showToast({ type: 'error', title: `Could not use this ${noun}`, message: problem })
    void run(
      async () => {
        const { url } = await mediaApi.uploadImage(file, folder)
        await onSave(url)
      },
      `${capitalize(noun)} updated`,
      `Could not change the ${noun}`,
    )
  }

  const remove = () => void run(() => onSave(null), `${capitalize(noun)} removed`, `Could not remove the ${noun}`)

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger disabled={busy} aria-label={triggerLabel} className={triggerClassName}>
          {children(busy)}
        </DropdownMenuTrigger>
        <DropdownMenuContent align={align} className="w-52">
          {imageUrl && (
            <DropdownMenuItem onSelect={() => setViewing(true)}>
              <Icon name="visibility" className="text-[20px] text-muted" />
              View {noun}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => inputRef.current?.click()}>
            <Icon name="upload" className="text-[20px] text-muted" />
            Upload new {noun}
          </DropdownMenuItem>
          {imageUrl && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="danger" onSelect={remove}>
                <Icon name="delete" className="text-[20px]" />
                Remove {noun}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Xem ảnh lớn: Esc, nút ✕ hoặc bấm ra ngoài để đóng */}
      <Dialog open={viewing && Boolean(imageUrl)} onOpenChange={setViewing}>
        <DialogContent className="max-w-2xl items-center gap-3 p-4">
          <DialogTitle className="self-start">{title}</DialogTitle>
          <DialogDescription className="sr-only">{capitalize(noun)}</DialogDescription>
          {imageUrl && <img src={imageUrl} alt={`${title} ${noun}`} className="max-h-[70dvh] w-full rounded object-contain" />}
        </DialogContent>
      </Dialog>

      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_UPLOAD_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          upload(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </>
  )
}
