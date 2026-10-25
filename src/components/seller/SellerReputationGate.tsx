import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import EmptyState from '@/components/common/EmptyState'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'

interface SellerReputationGateProps {
  children: ReactNode
}

// Cổng kiểm tra điểm uy tín tối thiểu (Reputation score >= 50) theo Business Rules
export default function SellerReputationGate({ children }: SellerReputationGateProps) {
  const { user } = useAuth()
  const score = typeof user?.reputationScore === 'number' ? user.reputationScore : 100
  const isBlocked = Boolean(user && score < 50)

  if (isBlocked) {
    return (
      <EmptyState
        icon="warning"
        title="Không đủ điều kiện tạo và quản lý đấu giá"
        description={`Điểm uy tín của bạn hiện là ${score}/100. Bạn cần tối thiểu 50 điểm để tạo và quản lý phiên đấu giá.`}
        action={
          <Button asChild variant="secondary">
            <Link to={ROUTES.seller}>Về trang tổng quan Seller</Link>
          </Button>
        }
        className="rounded border border-line bg-surface p-8 sm:p-12 text-center"
      />
    )
  }

  return <>{children}</>
}
