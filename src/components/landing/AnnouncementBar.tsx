import Icon from '@/components/common/Icon'
import Marquee from '@/components/common/Marquee'

// Thông tin lấy theo SRS / business rules (FREE_SHIPPING_THRESHOLD, BR-02 điểm khởi đầu 50...)
const MESSAGES = [
  ['local_shipping', 'Free shipping on orders from 100.000₫'],
  ['bolt', 'Flash Sale: up to 50% off audio gear'],
  ['gavel', 'Live auctions every day, fair play with anti-sniping'],
  ['verified_user', 'Escrow protection on every order'],
  ['workspace_premium', 'New members start with 50 reputation points'],
]

// Dải thông báo chạy chữ trên cùng landing page
export default function AnnouncementBar() {
  return (
    <Marquee
      label="Announcements"
      duration={32}
      className="bg-brand py-1.5 text-[13px] font-medium text-white"
      buttonClassName="bg-brand text-white"
    >
      {MESSAGES.map(([icon, text]) => (
        <span key={text} className="inline-flex items-center gap-1.5 px-8 whitespace-nowrap">
          <Icon name={icon} className="text-[16px]" />
          {text}
        </span>
      ))}
    </Marquee>
  )
}
