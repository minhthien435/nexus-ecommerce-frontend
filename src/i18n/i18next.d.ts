// Kiểu cho t(): gõ sai key hoặc sai namespace là TypeScript báo lỗi
import type { Resources } from '@/locales/en'

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common'
    resources: Resources
  }
}
