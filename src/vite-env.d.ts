/// <reference types="vite/client" />

// Biến môi trường của dự án (xem .env.example)
interface ImportMetaEnv {
  /** mock: dữ liệu giả trong src/api/mock | real: gọi Backend thật */
  readonly VITE_API_MODE?: 'mock' | 'real'
  readonly VITE_API_BASE_URL?: string
  readonly VITE_MOCKAPI_URL?: string
  readonly VITE_MOCKAPI_RESOURCES?: string
  readonly VITE_MOCK_DELAY_MS?: string
  readonly VITE_GOOGLE_CLIENT_ID?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
