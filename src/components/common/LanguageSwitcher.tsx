import { useTranslation } from 'react-i18next'
import { useLanguage } from '@/hooks/useLanguage'
import { cn } from '@/lib/utils'
import { LANGUAGE_OPTIONS } from '@/utils/language'

// Nút chuyển nhanh EN | VI trên Header (khách và người đã đăng nhập đều dùng được)
export default function LanguageSwitcher({ className }: { className?: string }) {
  const { t } = useTranslation()
  const { language, setLanguage } = useLanguage()

  return (
    <div role="group" aria-label={t('language.label')} className={cn('inline-flex rounded border border-line p-0.5', className)}>
      {LANGUAGE_OPTIONS.map((option) => {
        const active = option.value === language
        return (
          <button
            key={option.value}
            type="button"
            lang={option.value}
            aria-pressed={active}
            aria-label={t('language.switchTo', { language: option.label })}
            onClick={() => setLanguage(option.value)}
            className={cn(
              'cursor-pointer rounded-sm border-0 px-1.5 py-0.5 text-xs font-semibold transition-colors duration-200',
              active ? 'bg-brand-tint text-action' : 'bg-transparent text-muted hover:text-ink',
            )}
          >
            {option.short}
          </button>
        )
      })}
    </div>
  )
}
