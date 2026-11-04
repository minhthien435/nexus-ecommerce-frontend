import { useRef, useState } from 'react'
import { mediaApi, toApiError, usersApi } from '@/api'
import Icon from '@/components/common/Icon'
import UserAvatar from '@/components/common/UserAvatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { IMAGE_UPLOAD_ACCEPT } from '@/constants/media'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { User } from '@/types'
import { checkImageFile, isUploadUnavailable } from '@/utils/imageFile'

// Ảnh đại diện bấm được như Facebook: nút máy ảnh ở góc, rê chuột phủ mờ, bấm mở menu Upload / Remove.
// Chọn ảnh: tải lên (POST /media/upload, thư mục avatars) rồi lưu hồ sơ (PATCH /users/profile { avatarUrl }),
// cập nhật luôn user trong AuthProvider nên header, thẻ này và form hồ sơ đổi ảnh ngay, không gọi lại /auth/me.
export default function AvatarChanger({ user }: { user: User }) {
  const { updateUser } = useAuth()
  const { showToast } = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const save = async (avatarUrl: string | null, done: string) => {
    const fresh = await usersApi.updateProfile({ avatarUrl })
    updateUser(fresh)
    showToast({ type: 'success', title: done })
  }

  const upload = async (file: File | undefined) => {
    if (!file || busy) return
    const problem = checkImageFile(file)
    if (problem) return showToast({ type: 'error', title: 'Could not use this photo', message: problem })
    setBusy(true)
    try {
      const { url } = await mediaApi.uploadImage(file, 'avatars')
      await save(url, 'Profile photo updated')
    } catch (e) {
      showToast({
        type: 'error',
        title: 'Could not change your photo',
        message: isUploadUnavailable(e) ? 'Uploading photos is not available yet. Paste an image link in the Avatar field instead.' : toApiError(e).message,
      })
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    try {
      await save(null, 'Profile photo removed')
    } catch (e) {
      showToast({ type: 'error', title: 'Could not remove your photo', message: toApiError(e).message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          disabled={busy}
          aria-label="Change profile photo"
          className="group relative shrink-0 cursor-pointer rounded-full border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-action/40 disabled:cursor-wait"
        >
          <UserAvatar fullName={user.fullName} avatarUrl={user.avatarUrl} size="lg" />
          {/* Rê chuột / focus: phủ mờ kèm máy ảnh; đang tải: vòng xoay */}
          <span
            className={cn(
              'absolute inset-0 flex items-center justify-center rounded-full bg-black/40 text-white transition-opacity',
              busy ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100',
            )}
            aria-hidden
          >
            <Icon name={busy ? 'autorenew' : 'photo_camera'} className={cn('text-[20px]', busy && 'animate-spin')} />
          </span>
          <span
            className="absolute -right-0.5 -bottom-0.5 flex size-6 items-center justify-center rounded-full border-2 border-surface bg-canvas text-ink shadow-xs"
            aria-hidden
          >
            <Icon name="photo_camera" className="text-[14px]" />
          </span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-52">
          <DropdownMenuItem onSelect={() => inputRef.current?.click()}>
            <Icon name="upload" className="text-[20px] text-muted" />
            Upload new photo
          </DropdownMenuItem>
          {user.avatarUrl && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="danger" onSelect={remove}>
                <Icon name="delete" className="text-[20px]" />
                Remove photo
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_UPLOAD_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          void upload(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </>
  )
}
