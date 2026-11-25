// Từ điển tiếng Anh, chia theo khu vực (namespace). Đây là bản gốc: kiểu của nó là khuôn cho mọi ngôn ngữ khác.
// Thêm khu vực mới: tạo en/<khu vực>.json + vi/<khu vực>.json, rồi thêm 1 dòng import ở file này và ở vi/index.ts.
import account from './account.json'
import admin from './admin.json'
import auction from './auction.json'
import auth from './auth.json'
import cart from './cart.json'
import catalog from './catalog.json'
import chat from './chat.json'
import checkout from './checkout.json'
import common from './common.json'
import engagement from './engagement.json'
import errors from './errors.json'
import home from './home.json'
import landing from './landing.json'
import layout from './layout.json'
import orders from './orders.json'
import seller from './seller.json'
import shop from './shop.json'
import support from './support.json'

export const en = { common, layout, account, errors, auth, cart, checkout, orders, seller, auction, shop, support, landing, home, catalog, chat, engagement, admin }

export type Resources = typeof en
export type Namespace = keyof Resources
