import { ROUTES } from '@/constants/routes'

/** Trang Checkout / Thanh toán: không hiện widget (đè lên nút đặt hàng), AI không được tự chuyển trang */
export const isCheckoutPath = (pathname: string) => pathname.startsWith(ROUTES.checkout)
