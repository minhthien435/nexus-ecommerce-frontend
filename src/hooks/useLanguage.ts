import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { DEFAULT_LANGUAGE, isAppLanguage, storeLanguage, type AppLanguage } from '@/utils/language'

// Ngôn ngữ đang dùng + hàm đổi ngôn ngữ (lưu trên máy).
// Khi BE trả preferredLanguage (BE-I18N-01) sẽ thêm: đã đăng nhập thì lưu cả vào tài khoản.
export function useLanguage() {
  const { i18n } = useTranslation()
  const current = i18n.resolvedLanguage ?? i18n.language
  const language: AppLanguage = isAppLanguage(current) ? current : DEFAULT_LANGUAGE

  const setLanguage = useCallback(
    (next: AppLanguage) => {
      storeLanguage(next)
      void i18n.changeLanguage(next)
    },
    [i18n],
  )

  return { language, setLanguage }
}
