import { Navigate } from 'react-router'
import BidTicker from '@/components/landing/BidTicker'
import CtaBanner from '@/components/landing/CtaBanner'
import FeatureShowcase from '@/components/landing/FeatureShowcase'
import HeroSection from '@/components/landing/HeroSection'
import HowItWorks from '@/components/landing/HowItWorks'
import PartnersStrip from '@/components/landing/PartnersStrip'
import PromoCarousel from '@/components/landing/PromoCarousel'
import StatsSection from '@/components/landing/StatsSection'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/hooks/useAuth'

// Issue 5: Landing page giới thiệu Nexus cho khách chưa đăng nhập (bố cục "A3" đã chốt).
// Việc mua sắm nằm ở Home page (ROUTES.home); người đã đăng nhập được chuyển thẳng sang đó.
export default function LandingPage() {
  const { status } = useAuth()
  if (status === 'authenticated') return <Navigate to={ROUTES.home} replace />

  return (
    <>
      <HeroSection />
      <PartnersStrip />
      <BidTicker />
      <PromoCarousel className="pt-8" />
      <StatsSection />
      <FeatureShowcase />
      <HowItWorks />
      <CtaBanner />
    </>
  )
}
