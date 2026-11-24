// Từ điển tiếng Việt. Gán kiểu Resources (khuôn tiếng Anh) nên thiếu key nào TypeScript báo lỗi ngay.
import type { Resources } from '../en'
import account from './account.json'
import auction from './auction.json'
import auth from './auth.json'
import cart from './cart.json'
import catalog from './catalog.json'
import chat from './chat.json'
import checkout from './checkout.json'
import common from './common.json'
import errors from './errors.json'
import home from './home.json'
import landing from './landing.json'
import layout from './layout.json'
import orders from './orders.json'
import seller from './seller.json'
import support from './support.json'

export const vi: Resources = { common, layout, account, errors, auth, cart, checkout, orders, seller, auction, support, landing, home, catalog, chat }
