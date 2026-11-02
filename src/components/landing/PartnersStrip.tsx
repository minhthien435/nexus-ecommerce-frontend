import Icon from '@/components/common/Icon'

// Đối tác thanh toán và vận chuyển: PayOS (cổng thanh toán của Nexus, thay Stripe), GHN, GHTK và footer Stitch (VNPay, MoMo, VietQR)
const PARTNERS = ['VNPay', 'MoMo', 'VietQR', 'PayOS', 'GHN Express', 'GHTK']

export default function PartnersStrip() {
  return (
    <section aria-label="Payment and delivery partners" className="border-b border-line bg-surface">
      <div className="page-container flex flex-wrap items-center gap-x-6 gap-y-2 py-4 text-muted">
        <span className="text-xs font-semibold tracking-wide uppercase">Trusted partners</span>
        {PARTNERS.map((name) => (
          <span key={name} className="font-bold text-ink/70">
            {name}
          </span>
        ))}
        <span className="inline-flex items-center gap-1 text-success md:ml-auto">
          <Icon name="verified_user" className="text-[18px]" />
          Secure, PCI-DSS compliant payments
        </span>
      </div>
    </section>
  )
}
