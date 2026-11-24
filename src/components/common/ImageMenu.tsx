import { useTranslation } from 'react-i18next'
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
  /** Loại ảnh, dùng trong các câu: View photo, Upload new logo, Remove cover… (từ điển common: image.noun) */
  noun: ImageNoun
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

type ImageNoun = 'photo' | 'logo' | 'cover'

// Ảnh bấm được như Facebook: bấm mở menu View / Upload new / Remove. Chọn ảnh thì tải lên (POST /media/upload) rồi gọi
// onSave 1 lần với link mới; Remove gọi onSave(null). Dùng cho ảnh đại diện, logo và bìa shop.
export default function ImageMenu({ noun, title, imageUrl, folder, onSave, triggerLabel, triggerClassName, align = 'start', children }: ImageMenuProps) {
  const { t } = useTranslation()
  const { showToast } = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [viewing, setViewing] = useState(false)

  const nounText = t(`image.noun.${noun}`)
  const titleText = t(`image.nounTitle.${noun}`)

  const run = async (task: () => Promise<void>, done: string, failed: string) => {
    setBusy(true)
    try {
      await task()
      showToast({ type: 'success', title: done })
    } catch (e) {
      showToast({
        type: 'error',
        title: failed,
        message: isUploadUnavailable(e) ? t('image.uploadUnavailable') : toApiError(e).message,
      })
    } finally {
      setBusy(false)
    }
  }

  const upload = (file: File | undefined) => {
    if (!file || busy) return
    const problem = checkImageFile(file)
    if (problem) return showToast({ type: 'error', title: t('image.cannotUse', { noun: nounText }), message: problem })
    void run(
      async () => {
        const { url } = await mediaApi.uploadImage(file, folder)
        await onSave(url)
      },
      t('image.updated', { title: titleText }),
      t('image.cannotChange', { noun: nounText }),
    )
  }

  const remove = () => void run(() => onSave(null), t('image.removed', { title: titleText }), t('image.cannotRemove', { noun: nounText }))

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
              {t('image.view', { noun: nounText })}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => inputRef.current?.click()}>
            <Icon name="upload" className="text-[20px] text-muted" />
            {t('image.upload', { noun: nounText })}
          </DropdownMenuItem>
          {imageUrl && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="danger" onSelect={remove}>
                <Icon name="delete" className="text-[20px]" />
                {t('image.remove', { noun: nounText })}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Xem ảnh lớn: Esc, nút ✕ hoặc bấm ra ngoài để đóng */}
      <Dialog open={viewing && Boolean(imageUrl)} onOpenChange={setViewing}>
        <DialogContent className="max-w-2xl items-center gap-3 p-4">
          <DialogTitle className="self-start">{title}</DialogTitle>
          <DialogDescription className="sr-only">{titleText}</DialogDescription>
          {imageUrl && <img src={imageUrl} alt={t('image.alt', { name: title, noun: nounText })} className="max-h-[70dvh] w-full rounded object-contain" />}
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
