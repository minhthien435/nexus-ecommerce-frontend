import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

// Test FE: dùng chung alias @ và plugin của vite.config.ts.
//   npm test          chạy toàn bộ test
//   npm run test:cov  chạy test + đo độ bao phủ (bảng % ở terminal, HTML ở coverage/index.html)
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      // Trình duyệt giả để có localStorage, document... như khi chạy thật
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
      // Giờ cố định để kết quả định dạng ngày giờ giống nhau trên mọi máy
      env: { TZ: 'UTC' },
      restoreMocks: true,
      // Mỗi file test bắt đầu ở tiếng Anh (xem src/test/setup.ts)
      setupFiles: ['src/test/setup.ts'],
      coverage: {
        provider: 'v8',
        // Đo trên toàn bộ code FE (kể cả file chưa có test) để con số phản ánh đúng thực tế
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/*.test.{ts,tsx}', 'src/**/*.d.ts', 'src/main.tsx', 'src/types/**', 'src/api/mock/**', 'src/test/**'],
        reporter: ['text', 'html', 'json-summary'],
      },
    },
  }),
)
