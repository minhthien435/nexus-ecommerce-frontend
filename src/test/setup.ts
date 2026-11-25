// Chạy trước mọi file test (vitest setupFiles). App mở mặc định tiếng Việt (DEFAULT_LANGUAGE = 'vi'), nhưng các test
// viết theo chữ tiếng Anh của từ điển gốc: bắt đầu mỗi file ở 'en'. Test nào cần tiếng Việt thì tự changeLanguage('vi').
import i18n from '@/i18n'

await i18n.changeLanguage('en')
