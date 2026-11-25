// Khởi tạo i18n (FE-I18N-01). Import 1 lần ở App.tsx, các component dùng useTranslation('<khu vực>').
// Quy ước key: <khu vực>.json → <màn hoặc khối>.<phần tử>, ví dụ t('header.logIn') trong namespace 'layout'.
// Không dịch: tên sản phẩm, tên shop, nội dung người dùng nhập, mã đơn, ký hiệu ₫.
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { en } from '@/locales/en'
import { vi } from '@/locales/vi'
import { FALLBACK_LANGUAGE, pickInitialLanguage, readStoredLanguage } from '@/utils/language'

void i18n.use(initReactI18next).init({
  resources: { en, vi },
  lng: pickInitialLanguage({ stored: readStoredLanguage() }),
  fallbackLng: FALLBACK_LANGUAGE,
  ns: Object.keys(en),
  defaultNS: 'common',
  // React đã tự escape khi render
  interpolation: { escapeValue: false },
})

// Thẻ <html lang> theo ngôn ngữ: trình đọc màn hình và trình duyệt chọn đúng cách đọc / gạch nối
const syncHtmlLang = (language: string) => {
  if (typeof document !== 'undefined') document.documentElement.lang = language
}
syncHtmlLang(i18n.language)
i18n.on('languageChanged', syncHtmlLang)

export default i18n
