import { useTranslation } from 'react-i18next'
import { usersApi } from '@/api'
import Icon from '@/components/common/Icon'
import ImageMenu from '@/components/common/ImageMenu'
import UserAvatar from '@/components/common/UserAvatar'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/lib/utils'
import type { User } from '@/types'

// Ảnh đại diện bấm được như Facebook: nút máy ảnh ở góc, rê chuột phủ mờ, bấm mở menu View / Upload / Remove.
// Lưu 1 request (PATCH /users/profile { avatarUrl }) rồi cập nhật user trong AuthProvider, nên header, thẻ này và
// form hồ sơ đổi ảnh ngay, không gọi lại /auth/me.
export default function AvatarChanger({ user }: { user: User }) {
  const { t } = useTranslation('account')
  const { updateUser } = useAuth()

  return (
    <ImageMenu
      noun="photo"
      title={user.fullName}
      imageUrl={user.avatarUrl}
      folder="avatars"
      onSave={async (avatarUrl) => updateUser(await usersApi.updateProfile({ avatarUrl }))}
      triggerLabel={t('sidebar.changePhoto')}
      triggerClassName="group relative shrink-0 cursor-pointer rounded-full border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-action/40 disabled:cursor-wait"
    >
      {(busy) => (
        <>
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
        </>
      )}
    </ImageMenu>
  )
}
