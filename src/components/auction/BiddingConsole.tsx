import { useState, useMemo } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { formatVND, formatCountdown } from '@/utils/format'
import type { Auction } from '@/types'
import type { AuctionRoomState } from '@/hooks/useAuctionRoom'
import { ROUTES } from '@/constants/routes'
import Badge from '@/components/common/Badge'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface BiddingConsoleProps {
  auction: Auction
  roomState: AuctionRoomState
}

export default function BiddingConsole({ auction, roomState }: BiddingConsoleProps) {
  const { user } = useAuth()
  const { showToast } = useToast()
  const location = useLocation()

  const {
    currentPrice,
    remainingSeconds,
    winner,
    isSniped,
    snipedInfo,
    userBidStatus,
    highestBidderId,
    isSubmitting,
    placeBid,
  } = roomState

  const bidStep = auction.bidStep || 50_000
  const minNextBid = currentPrice + bidStep

  const [enteredAmount, setEnteredAmount] = useState<number | null>(null)
  const [inputError, setInputError] = useState<string | null>(null)

  // Giá hiển thị: nếu user đã nhập và >= minNextBid thì dùng, ngược lại mặc định minNextBid
  const activeBidAmount = enteredAmount != null && enteredAmount >= minNextBid ? enteredAmount : minNextBid

  const isSeller = Boolean(user && user.id === auction.seller.id)
  const isEnded = remainingSeconds <= 0 || auction.status === 'ENDED' || Boolean(winner)
  const isUpcoming = auction.status === 'SCHEDULED' && remainingSeconds > 0

  // 1. BR-5.2.2: Chống tự nâng giá (Self-Outbid Prohibition)
  const isLeading = Boolean(
    user && (
      (highestBidderId && highestBidderId === user.id) ||
      (auction.highestBidderId && auction.highestBidderId === user.id) ||
      userBidStatus === 'highest'
    )
  )

  // 2. SRS & BR: Kiểm tra uy tín tối thiểu để đấu giá (yêu cầu >= 50 điểm)
  const userRep = typeof user?.reputationScore === 'number' ? user.reputationScore : 100
  const isLowRep = Boolean(user && userRep < 50)

  // 3. Kiểm tra số tiền hợp lệ (>= minNextBid)
  const isInvalidAmount = activeBidAmount < minNextBid

  // Tổng hợp điều kiện disable nút đặt giá
  const isBidDisabled = isLeading || isEnded || isLowRep || isInvalidAmount || isSubmitting

  // Cộng thêm tiền vào mức giá đang chọn
  const handleQuickAdd = (addAmount: number) => {
    if (isLeading || isEnded || isLowRep) return
    const base = activeBidAmount >= minNextBid ? activeBidAmount : minNextBid
    const nextAmount = base + addAmount
    setEnteredAmount(nextAmount)
    setInputError(null)
  }

  // Đặt lại mức tối thiểu
  const handleSetMinBid = () => {
    if (isLeading || isEnded || isLowRep) return
    setEnteredAmount(minNextBid)
    setInputError(null)
  }

  // Tăng / giảm từng bước giá (+/- 1 step)
  const handleStepChange = (direction: 1 | -1) => {
    if (isLeading || isEnded || isLowRep) return
    const base = activeBidAmount >= minNextBid ? activeBidAmount : minNextBid
    const nextAmount = Math.max(minNextBid, base + direction * bidStep)
    setEnteredAmount(nextAmount)
    setInputError(null)
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = Number(e.target.value.replace(/\D/g, ''))
    setEnteredAmount(value)
    if (value < minNextBid) {
      setInputError(`Mức giá tối thiểu hợp lệ là ${formatVND(minNextBid)}`)
    } else {
      setInputError(null)
    }
  }

  const handleSubmitBid = async (e: React.FormEvent) => {
    e.preventDefault()

    if (isLeading) {
      showToast({
        title: 'Không thể đặt giá',
        message: 'Bạn đang là người trả giá cao nhất. Vui lòng chờ người khác đặt giá trước khi nâng tiếp.',
        type: 'error',
      })
      return
    }

    if (isLowRep) {
      showToast({
        title: 'Điểm uy tín không đủ',
        message: 'Tài khoản cần có điểm uy tín tối thiểu từ 50 để tham gia đặt giá.',
        type: 'error',
      })
      return
    }

    if (activeBidAmount < minNextBid) {
      setInputError(`Mức giá phải tối thiểu là ${formatVND(minNextBid)}`)
      return
    }

    const res = await placeBid(activeBidAmount, user?.id)
    if (res.success) {
      showToast({
        title: 'Đặt giá thành công!',
        message: `Bạn đã đặt mức giá ${formatVND(activeBidAmount)} dẫn đầu phiên đấu giá.`,
        type: 'success',
      })
      setInputError(null)
      setEnteredAmount(null) // Reset về minNextBid mới
    } else {
      showToast({
        title: 'Đặt giá không thành công',
        message: res.message || 'Vui lòng kiểm tra lại mức giá và thử lại.',
        type: 'error',
      })
      if (res.message) {
        setInputError(res.message)
      }
    }
  }

  // Nội dung chữ trên nút đặt giá
  const getButtonText = () => {
    if (isSubmitting) return 'Đang gửi giá thầu...'
    if (isLeading) return 'Bạn đang dẫn đầu - Chờ người khác đặt giá'
    if (isEnded) return 'Phiên đấu giá đã kết thúc'
    if (isLowRep) return 'Điểm uy tín không đủ để đặt giá'
    if (isInvalidAmount) return `Mức giá tối thiểu ${formatVND(minNextBid)}`
    return `Đặt giá ${formatVND(activeBidAmount)}`
  }

  // Helper text bên dưới nút khi disabled
  const helperInfo = useMemo(() => {
    if (isLeading) {
      return {
        color: 'text-amber-600 dark:text-amber-400',
        icon: 'info',
        text: 'Bạn đang là người trả giá cao nhất. Vui lòng chờ người khác đặt giá trước khi nâng tiếp.',
      }
    }
    if (isLowRep) {
      return {
        color: 'text-rose-500',
        icon: 'error',
        text: `Điểm uy tín của bạn là ${userRep}/100. Cần tối thiểu 50 điểm để tham gia đấu giá.`,
      }
    }
    if (isEnded) {
      return {
        color: 'text-muted',
        icon: 'lock',
        text: 'Phiên đấu giá đã kết thúc, không thể gửi thêm giá thầu.',
      }
    }
    return null
  }, [isLeading, isLowRep, isEnded, userRep])

  const statusLabel = useMemo(() => {
    if (isEnded) return { text: 'ĐÃ KẾT THÚC', variant: 'soft' as const, className: 'bg-line text-muted' }
    if (isUpcoming) return { text: 'SẮP DIỄN RA', variant: 'soft' as const, className: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200' }
    return { text: 'ĐANG ĐẤU GIÁ', variant: 'live' as const, className: '' }
  }, [isEnded, isUpcoming])

  return (
    <div className="rounded-lg border border-line bg-surface p-5 shadow-sm space-y-4">
      {/* Header trạng thái & Đồng hồ đếm ngược */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-2">
          <Badge variant={statusLabel.variant} className={`px-2.5 py-1 text-xs uppercase tracking-wide ${statusLabel.className}`}>
            {!isEnded && !isUpcoming && <span className="size-2 animate-live-pulse rounded-full bg-white mr-1.5 inline-block" />}
            {statusLabel.text}
          </Badge>
          <span className="text-xs text-muted">
            Mã phiên: <strong className="font-mono text-foreground">{auction.id}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2 text-right">
          <Icon name="timer" className="text-xl text-amber-500 animate-pulse" />
          <div>
            <div className="text-[11px] uppercase tracking-wider text-muted font-medium">Thời gian còn lại</div>
            <div className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono tabular-nums leading-none">
              {isEnded ? '00:00:00' : formatCountdown(remainingSeconds)}
            </div>
          </div>
        </div>
      </div>

      {/* Thông báo Anti-sniping active */}
      {isSniped && (
        <div className="rounded border border-amber-300 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5 animate-fadeIn">
          <Icon name="alarm" className="text-base text-amber-600 mt-0.5 shrink-0" />
          <div>
            <strong className="font-semibold block">⏱️ Kích hoạt tính năng chống giật phút chót!</strong>
            {snipedInfo?.message || 'Phiên đấu giá vừa được tự động gia hạn thêm 60 giây do có giá thầu ở phút chót.'}
          </div>
        </div>
      )}

      {/* State Banner: Dẫn đầu / Bị vượt qua / Đã kết thúc */}
      {isLeading && !isEnded && (
        <div className="rounded border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2 animate-fadeIn">
          <Icon name="check_circle" className="text-base text-emerald-600 shrink-0" />
          <span>
            <strong>Tuyệt vời!</strong> Bạn đang là người trả giá cao nhất cho sản phẩm này.
          </span>
        </div>
      )}

      {!isLeading && userBidStatus === 'outbid' && !isEnded && (
        <div className="rounded border border-rose-300 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2 animate-fadeIn">
          <div className="flex items-center gap-2">
            <Icon name="warning" className="text-base text-rose-600 shrink-0" />
            <span>
              <strong>Bạn đã bị vượt qua!</strong> Hãy nâng mức giá để tiếp tục dẫn đầu.
            </span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            className="h-7 text-xs border-rose-300 text-rose-700 hover:bg-rose-100 dark:border-rose-700 dark:text-rose-300"
            onClick={() => handleQuickAdd(bidStep)}
          >
            Nâng giá ngay
          </Button>
        </div>
      )}

      {isEnded && (
        <div className="rounded border border-line bg-canvas p-4 text-center">
          <Icon name="emoji_events" className="mx-auto text-3xl text-amber-500 mb-1" />
          <h4 className="text-base font-bold text-foreground m-0">Phiên đấu giá đã kết thúc</h4>
          <p className="text-sm text-muted mt-1 m-0">
            {winner ? (
              <>
                Người chiến thắng: <strong className="text-foreground">{winner.winnerId}</strong> với mức giá{' '}
                <strong className="text-price">{formatVND(winner.finalPrice)}</strong>
              </>
            ) : (
              <>
                Mức giá kết thúc:{' '}
                <strong className="text-price">{formatVND(currentPrice)}</strong>
              </>
            )}
          </p>
        </div>
      )}

      {/* Khối giá hiện tại và các thông số bước giá */}
      <div className="rounded-lg bg-canvas/70 p-4 border border-line/80 space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="text-xs uppercase font-medium text-muted">Giá hiện tại</span>
          <span className="text-xs text-muted">
            {auction.bidCount} lượt đấu giá ({auction.bidderCount} người tham gia)
          </span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="text-3xl sm:text-4xl font-extrabold text-price tabular-nums tracking-tight">
            {formatVND(currentPrice)}
          </span>
          {auction.highestBidderMasked && (
            <span className="text-xs text-muted">
              bởi <span className="font-mono font-medium text-foreground">{auction.highestBidderMasked}</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-y-1 text-xs text-muted border-t border-line/60 pt-2">
          <span>
            Bước giá: <strong className="text-foreground">+{formatVND(bidStep)}</strong>
          </span>
          <span>
            Giá tối thiểu lượt tới: <strong className="text-action font-semibold">{formatVND(minNextBid)}</strong>
          </span>
        </div>
      </div>

      {/* Form Đặt Giá hoặc Cảnh báo quyền / Login */}
      {!isEnded && !isUpcoming && (
        <div className="space-y-3 pt-1">
          {/* Trường hợp Seller của item: Chặn theo BR-05 */}
          {isSeller ? (
            <div className="rounded border border-amber-200 bg-amber-50/60 dark:bg-amber-950/20 p-4 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
              <Icon name="info" className="text-base text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong className="font-semibold block mb-0.5">Thông báo cho Người bán</strong>
                Bạn là chủ sở hữu phiên đấu giá này. Theo quy chế đấu giá minh bạch, người bán không được tham gia đặt giá trên sản phẩm của chính mình.
              </div>
            </div>
          ) : !user ? (
            /* Trường hợp khách chưa đăng nhập */
            <div className="rounded border border-line bg-canvas p-4 text-center space-y-2">
              <p className="text-xs text-muted m-0">Vui lòng đăng nhập tài khoản để tham gia đặt giá thầu.</p>
              <Button asChild className="w-full">
                <Link to={`${ROUTES.login}?redirect=${encodeURIComponent(location.pathname)}`}>
                  <Icon name="login" className="text-base mr-1.5" />
                  Đăng nhập để đấu giá
                </Link>
              </Button>
            </div>
          ) : (
            /* Form Đặt Giá Realtime */
            <form onSubmit={handleSubmitBid} className="space-y-3">
              {/* Nút tăng nhanh */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-muted block">
                    Cộng thêm theo bước giá:
                  </label>
                  {activeBidAmount > minNextBid && (
                    <button
                      type="button"
                      disabled={isLeading || isEnded || isLowRep}
                      onClick={handleSetMinBid}
                      className="text-[11px] text-action hover:underline font-medium cursor-pointer disabled:opacity-40"
                    >
                      Về mức tối thiểu ({formatVND(minNextBid)})
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isLeading || isEnded || isLowRep || activeBidAmount === minNextBid}
                    className="text-xs py-1.5 font-medium disabled:opacity-40 disabled:cursor-not-allowed"
                    onClick={handleSetMinBid}
                    title="Đặt mức giá tối thiểu hợp lệ"
                  >
                    Tối thiểu
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isLeading || isEnded || isLowRep}
                    className="text-xs py-1.5 font-medium disabled:opacity-40 disabled:cursor-not-allowed"
                    onClick={() => handleQuickAdd(bidStep)}
                    title={`Cộng thêm ${formatVND(bidStep)}`}
                  >
                    +{formatVND(bidStep)}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isLeading || isEnded || isLowRep}
                    className="text-xs py-1.5 font-medium disabled:opacity-40 disabled:cursor-not-allowed"
                    onClick={() => handleQuickAdd(bidStep * 2)}
                    title={`Cộng thêm ${formatVND(bidStep * 2)}`}
                  >
                    +{formatVND(bidStep * 2)}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isLeading || isEnded || isLowRep}
                    className="text-xs py-1.5 font-medium disabled:opacity-40 disabled:cursor-not-allowed"
                    onClick={() => handleQuickAdd(bidStep * 5)}
                    title={`Cộng thêm ${formatVND(bidStep * 5)}`}
                  >
                    +{formatVND(bidStep * 5)}
                  </Button>
                </div>
              </div>

              {/* Ô nhập giá số kèm nút - và + */}
              <div className="space-y-1">
                <label htmlFor="customBidInput" className="text-xs font-medium text-muted block">
                  Số tiền muốn đặt (VNĐ):
                </label>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={isLeading || isEnded || isLowRep || activeBidAmount <= minNextBid}
                    onClick={() => handleStepChange(-1)}
                    className="size-10 shrink-0 text-lg font-bold disabled:opacity-30 disabled:cursor-not-allowed"
                    title="Giảm 1 bước giá"
                  >
                    -
                  </Button>
                  <div className="relative flex-1">
                    <input
                      id="customBidInput"
                      type="text"
                      inputMode="numeric"
                      disabled={isLeading || isEnded || isLowRep}
                      value={activeBidAmount ? activeBidAmount.toLocaleString('vi-VN') : ''}
                      onChange={handleInputChange}
                      placeholder={minNextBid.toLocaleString('vi-VN')}
                      className="w-full rounded border border-line bg-surface px-3 py-2 text-base font-bold text-foreground tabular-nums text-center focus:border-action focus:outline-none focus:ring-1 focus:ring-action disabled:bg-canvas disabled:text-muted disabled:cursor-not-allowed"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted">
                      VNĐ
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={isLeading || isEnded || isLowRep}
                    onClick={() => handleStepChange(1)}
                    className="size-10 shrink-0 text-lg font-bold disabled:opacity-30 disabled:cursor-not-allowed"
                    title="Tăng 1 bước giá"
                  >
                    +
                  </Button>
                </div>
                {inputError && !isLeading && (
                  <p className="text-xs text-rose-500 font-medium m-0 flex items-center gap-1 mt-1">
                    <Icon name="error" className="text-sm" />
                    {inputError}
                  </p>
                )}
              </div>

              {/* Nút gửi bid với trạng thái Disabled & Visual Feedback */}
              <div>
                <Button
                  type="submit"
                  size="lg"
                  disabled={isBidDisabled}
                  className={cn(
                    'w-full text-base font-bold py-3 transition-colors duration-200 select-none',
                    isBidDisabled
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed hover:bg-gray-300 dark:bg-gray-800 dark:text-gray-400'
                      : 'bg-orange-600 hover:bg-orange-700 text-white shadow-md cursor-pointer'
                  )}
                >
                  {isSubmitting ? (
                    <span className="flex items-center gap-2">
                      <Icon name="sync" className="animate-spin text-lg" />
                      {getButtonText()}
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <Icon name={isLeading ? 'check_circle' : 'gavel'} className="text-lg" />
                      {getButtonText()}
                    </span>
                  )}
                </Button>

                {/* Helper text giải thích bên dưới nút nếu đang bị disabled */}
                {helperInfo && (
                  <p className={cn('text-xs font-medium text-center m-0 flex items-center justify-center gap-1.5 mt-2.5', helperInfo.color)}>
                    <Icon name={helperInfo.icon} className="text-sm shrink-0" />
                    <span>{helperInfo.text}</span>
                  </p>
                )}
              </div>
            </form>
          )}
        </div>
      )}

      {/* Quy tắc chống giật (Anti-sniping hint) */}
      <div className="border-t border-line/60 pt-3 text-[11px] text-muted flex items-start gap-1.5">
        <Icon name="shield" className="text-sm text-action mt-0.5 shrink-0" />
        <span>
          <strong>Quy tắc bảo vệ:</strong> Các lượt đặt giá trong 60 giây cuối sẽ tự động gia hạn thêm 60 giây để đảm bảo công bằng (tối đa 10 lần gia hạn).
        </span>
      </div>
    </div>
  )
}
