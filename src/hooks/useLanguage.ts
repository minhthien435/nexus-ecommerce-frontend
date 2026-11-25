import { useCallback, useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { usersApi } from '@/api'
import { AuthContext } from '@/contexts/AuthContext'
import { ToastContext } from '@/contexts/ToastContext'
import i18next from '@/i18n'
import type { User } from '@/types'
import { DEFAULT_LANGUAGE, isAppLanguage, shouldSaveLanguageToAccount, storeLanguage, type AppLanguage } from '@/utils/language'

// Bấm đổi liên tục (EN → VI → EN): gửi PATCH lần lượt để tài khoản giữ đúng lựa chọn cuối cùng
let savingQueue: Promise<unknown> = Promise.resolve()
function saveAccountLanguage(language: AppLanguage): Promise<User> {
  const request = savingQueue.then(() => usersApi.updateProfile({ preferredLanguage: language }))
  savingQueue = request.catch(() => undefined)
  return request
}

// Ngôn ngữ đang dùng + hàm đổi ngôn ngữ: đổi ngay, lưu trên máy, và đã đăng nhập thì lưu cả vào tài khoản
// (PATCH /users/profile { preferredLanguage }, BE ca5d07b). Dùng useContext trực tiếp vì App.tsx gọi hook này
// bên ngoài AuthProvider / ToastProvider: khi đó chỉ đổi trên máy.
export function useLanguage() {
  const { i18n } = useTranslation()
  const auth = useContext(AuthContext)
  const toast = useContext(ToastContext)
  const current = i18n.resolvedLanguage ?? i18n.language
  const language: AppLanguage = isAppLanguage(current) ? current : DEFAULT_LANGUAGE

  const setLanguage = useCallback(
    (next: AppLanguage) => {
      storeLanguage(next)
      void i18n.changeLanguage(next)
      if (!auth || !shouldSaveLanguageToAccount({ signedIn: auth.status === 'authenticated', saved: auth.user?.preferredLanguage, next })) {
        return
      }
      saveAccountLanguage(next)
        .then((fresh) => auth.updateUser({ preferredLanguage: fresh.preferredLanguage }))
        .catch((error: unknown) => {
          // Giao diện vẫn giữ ngôn ngữ mới (đã lưu trên máy); chỉ báo câu thân thiện, lỗi gốc để ở console
          console.error('[language] Không lưu được preferredLanguage vào tài khoản', error)
          toast?.showToast({
            type: 'warning',
            icon: 'cloud_off',
            title: i18next.t('language.saveFailedTitle'),
            message: i18next.t('language.saveFailed'),
          })
        })
    },
    [i18n, auth, toast],
  )

  return { language, setLanguage }
}
