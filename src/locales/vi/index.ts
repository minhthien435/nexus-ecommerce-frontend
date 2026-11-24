// Từ điển tiếng Việt. Gán kiểu Resources (khuôn tiếng Anh) nên thiếu key nào TypeScript báo lỗi ngay.
import type { Resources } from '../en'
import account from './account.json'
import common from './common.json'
import layout from './layout.json'

export const vi: Resources = { common, layout, account }
