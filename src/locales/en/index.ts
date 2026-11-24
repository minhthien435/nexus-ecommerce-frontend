// Từ điển tiếng Anh, chia theo khu vực (namespace). Đây là bản gốc: kiểu của nó là khuôn cho mọi ngôn ngữ khác.
// Thêm khu vực mới: tạo en/<khu vực>.json + vi/<khu vực>.json, rồi thêm 1 dòng import ở file này và ở vi/index.ts.
import account from './account.json'
import auth from './auth.json'
import cart from './cart.json'
import checkout from './checkout.json'
import common from './common.json'
import errors from './errors.json'
import layout from './layout.json'
import orders from './orders.json'
import support from './support.json'

export const en = { common, layout, account, errors, auth, cart, checkout, orders, support }

export type Resources = typeof en
export type Namespace = keyof Resources
