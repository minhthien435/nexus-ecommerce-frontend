// Từ điển tiếng Anh, chia theo khu vực (namespace). Đây là bản gốc: kiểu của nó là khuôn cho mọi ngôn ngữ khác.
// Thêm khu vực mới: tạo en/<khu vực>.json + vi/<khu vực>.json, rồi thêm 1 dòng import ở file này và ở vi/index.ts.
import account from './account.json'
import common from './common.json'
import layout from './layout.json'

export const en = { common, layout, account }

export type Resources = typeof en
export type Namespace = keyof Resources
