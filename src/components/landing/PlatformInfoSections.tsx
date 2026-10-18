import { Link } from 'react-router'
import { ROUTES } from '@/constants/routes'
import { Button } from '@/components/ui/button'

export function PlatformFeaturesSection() {
  const features = [
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-7 h-7">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      ),
      title: 'Escrow-Protected Payments',
      desc: 'Buyer funds are safely held in escrow and only released to sellers once you inspect and confirm satisfaction with your order.',
    },
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-7 h-7">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      ),
      title: 'Real-Time Transparent Auctions',
      desc: 'Fair, transparent live bidding with sub-second WebSocket updates, automated anti-sniping extensions, and verifiable bid histories.',
    },
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-7 h-7">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
      title: '100% Verified Merchants',
      desc: 'Every seller undergoes stringent identity authentication (KYC) and continuous reputation scoring to eliminate counterfeit goods.',
    },
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-7 h-7">
          <rect x="1" y="3" width="15" height="13" />
          <polygon points="16 8 20 8 23 11 23 16 16 16 8" />
          <circle cx="5.5" cy="18.5" r="2.5" />
          <circle cx="18.5" cy="18.5" r="2.5" />
        </svg>
      ),
      title: 'Nationwide Express Shipping',
      desc: 'Integrated with Vietnam’s top logistics carriers (GHN, GHTK) with real-time tracking from dispatch to doorstep.',
    },
  ]

  return (
    <section className="py-16 bg-surface border-b border-border" aria-labelledby="features-heading">
      <div className="w-full max-w-7xl mx-auto px-4">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-brand bg-brand-tint px-3 py-1 rounded-full mb-3">
            Core Values
          </span>
          <h2 id="features-heading" className="text-2xl md:text-3xl font-extrabold text-text tracking-tight mb-3">
            Engineered for Trust &amp; Fair Bidding
          </h2>
          <p className="text-base text-text-secondary m-0 leading-relaxed">
            Nexus bridges the gap between conventional e-commerce marketplaces and high-stakes real-time auctions with bank-grade security.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((item, idx) => (
            <div key={idx} className="p-7 bg-bg border border-border rounded-lg transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:border-brand-line">
              <div className="w-13 h-13 flex items-center justify-center rounded-xl bg-brand-tint text-brand mb-5">
                {item.icon}
              </div>
              <h3 className="text-lg font-bold text-text mb-2.5">{item.title}</h3>
              <p className="text-sm text-text-secondary leading-relaxed m-0">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export function PlatformProcessSection() {
  const steps = [
    {
      num: '1',
      title: 'Browse & Discover',
      desc: 'Search verified catalogs or watch upcoming live auction rooms with certified condition reports.',
    },
    {
      num: '2',
      title: 'Place Bids or Buy Direct',
      desc: 'Compete in live bidding countdowns with proxy bidding or purchase immediately at fixed prices.',
    },
    {
      num: '3',
      title: 'Secure Escrow Checkout',
      desc: 'Pay with VietQR, MoMo, VNPay or Visa. Funds remain locked in escrow until item verification.',
    },
    {
      num: '4',
      title: 'Delivery & Inspection',
      desc: 'Receive trackable delivery with a dedicated 48-hour inspection period before final release.',
    },
  ]

  return (
    <section className="py-16 bg-bg border-b border-border" aria-labelledby="process-heading">
      <div className="w-full max-w-7xl mx-auto px-4">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-brand bg-brand-tint px-3 py-1 rounded-full mb-3">
            How It Works
          </span>
          <h2 id="process-heading" className="text-2xl md:text-3xl font-extrabold text-text tracking-tight mb-3">
            Simple, Transparent, and Safe
          </h2>
          <p className="text-base text-text-secondary m-0 leading-relaxed">
            From your first bid to doorstep delivery, every step is safeguarded by the Nexus Guarantee.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((step) => (
            <div key={step.num} className="relative bg-surface border border-border rounded-lg pt-8 p-6 text-left shadow-xs">
              <span className="absolute -top-4 left-6 w-8 h-8 bg-brand text-white text-sm font-extrabold flex items-center justify-center rounded-full shadow-sm">
                {step.num}
              </span>
              <h3 className="text-base font-bold text-text mb-2 mt-2">{step.title}</h3>
              <p className="text-[13px] text-text-secondary leading-normal m-0">{step.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export function PlatformGuaranteeSection() {
  return (
    <section className="py-16 bg-surface border-b border-border" aria-label="Buyer Protection Guarantee">
      <div className="w-full max-w-7xl mx-auto px-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center p-8 md:p-10 bg-brand-tint border border-brand-line rounded-2xl">
          <div>
            <h3 className="text-2xl md:text-3xl font-extrabold text-text mb-3">
              The Nexus Buyer Protection Promise
            </h3>
            <p className="text-[15px] text-text-secondary leading-relaxed mb-5">
              We believe online auctions should never feel uncertain. If an item arrives damaged, materially different from its appraisal, or is delayed, our 24/7 resolution team ensures a full refund.
            </p>
            <ul className="list-none p-0 m-0 flex flex-col gap-3">
              <li className="flex items-center gap-2.5 text-sm font-semibold text-text">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-brand shrink-0">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                100% Money-Back Guarantee for counterfeit claims
              </li>
              <li className="flex items-center gap-2.5 text-sm font-semibold text-text">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-brand shrink-0">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Direct dispute mediation within 24 hours
              </li>
              <li className="flex items-center gap-2.5 text-sm font-semibold text-text">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-brand shrink-0">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Verified seller background checks and performance audits
              </li>
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-surface border border-border p-5 rounded-lg text-center shadow-xs">
              <strong className="block text-2xl font-bold text-action mb-1">99.8%</strong>
              <span className="text-xs text-text-secondary">Positive Resolution Rate</span>
            </div>
            <div className="bg-surface border border-border p-5 rounded-lg text-center shadow-xs">
              <strong className="block text-2xl font-bold text-action mb-1">48 Hours</strong>
              <span className="text-xs text-text-secondary">Post-delivery Inspection Window</span>
            </div>
            <div className="bg-surface border border-border p-5 rounded-lg text-center shadow-xs">
              <strong className="block text-2xl font-bold text-action mb-1">15,000+</strong>
              <span className="text-xs text-text-secondary">Auctions Completed Safely</span>
            </div>
            <div className="bg-surface border border-border p-5 rounded-lg text-center shadow-xs">
              <strong className="block text-2xl font-bold text-action mb-1">24/7</strong>
              <span className="text-xs text-text-secondary">Dedicated Dispute Support</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export function PlatformCtaSection() {
  return (
    <section className="py-16 bg-gradient-to-br from-gray-900 to-gray-800 text-white" aria-labelledby="cta-heading">
      <div className="w-full max-w-2xl mx-auto px-4 text-center">
        <h2 id="cta-heading" className="text-2xl md:text-3xl font-extrabold tracking-tight mb-4">
          Ready to experience the next evolution in online commerce?
        </h2>
        <p className="text-base text-gray-300 mb-8 leading-relaxed">
          Join thousands of smart buyers and certified merchants in Vietnam’s premier verified marketplace and live auction platform.
        </p>
        <div className="flex justify-center gap-4 flex-wrap">
          <Button asChild size="lg">
            <Link to={ROUTES.register}>
              Create Free Account
            </Link>
          </Button>
          <Button asChild variant="outline-white" size="lg" className="bg-white/10 border-white/20 hover:not-disabled:bg-white/20">
            <Link to={ROUTES.login}>
              Sign In to Bid
            </Link>
          </Button>
        </div>
      </div>
    </section>
  )
}
