import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import Icon from '@/components/common/Icon'
import { cn } from '@/lib/utils'

interface UserAvatarProps {
  fullName?: string
  avatarUrl?: string | null
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const getInitials = (name?: string) =>
  (name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .slice(-2)
    .join('')
    .toUpperCase()

const SIZE_MAP = {
  sm: {
    container: 'size-7 text-[11px]',
    icon: 'text-[16px]',
  },
  md: {
    container: 'size-10 text-sm',
    icon: 'text-[20px]',
  },
  lg: {
    container: 'size-14 text-lg',
    icon: 'text-[24px]',
  },
} as const

export default function UserAvatar({ fullName, avatarUrl, size = 'sm', className }: UserAvatarProps) {
  const { t } = useTranslation()
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const sizeConfig = SIZE_MAP[size]
  const initials = getInitials(fullName)
  const hasError = Boolean(avatarUrl && failedUrl === avatarUrl)

  if (avatarUrl && !hasError) {
    return (
      <img
        src={avatarUrl}
        alt={fullName ? t('avatarOf', { name: fullName }) : t('userAvatar')}
        onError={() => setFailedUrl(avatarUrl)}
        className={cn(sizeConfig.container, 'shrink-0 rounded-full border border-line object-cover', className)}
      />
    )
  }

  return (
    <span
      className={cn(
        sizeConfig.container,
        'flex shrink-0 items-center justify-center rounded-full bg-brand-tint font-bold text-action select-none',
        className,
      )}
      aria-hidden="true"
    >
      {initials || <Icon name="person" className={sizeConfig.icon} />}
    </span>
  )
}

