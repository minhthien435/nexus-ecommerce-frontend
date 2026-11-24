import { useCallback, useEffect, useRef, useState } from 'react'
import { auctionSocket } from '@/api/socket'
import { auctionApi, toApiError } from '@/api'
import { isApiError } from '@/api/client/errors'
import { AUCTION_EVENTS } from '@/constants/socketEvents'
import { formatVND } from '@/utils/format'

export interface Bid {
  id?: string
  bidderMaskedName: string
  amount: number
  bidTime: string
  bidderId?: string
}

export interface SnipedInfo {
  newEndTime?: string
  message?: string
  triggeredBySelf?: boolean
  extensionCount?: number
  remainingExtensions?: number
}

export interface PlaceBidResult {
  success: boolean
  message?: string
  messageKey?: string
  messageParams?: Record<string, string | number>
}

export interface AuctionEndedData {
  winnerId: string | null
  finalPrice: number | null
  status: string
}

/** Giai đoạn của phiên theo giờ thật: chưa mở (trước startTime), đang diễn ra, đã hết giờ / đã kết thúc */
export type AuctionPhase = 'UPCOMING' | 'LIVE' | 'ENDED'

export interface AuctionRoomSyncData {
  currentPrice?: number
  startTime?: string | null
  endTime?: string
  recentBids?: Bid[]
  highestBidderId?: string | null
}

export interface AuctionRoomState {
  isConnected: boolean
  currentPrice: number
  bidHistory: Bid[]
  phase: AuctionPhase
  /** Số giây tới giờ mở phiên (0 khi đã mở) */
  startsInSeconds: number
  /** Số giây tới giờ kết thúc phiên */
  remainingSeconds: number
  winner: AuctionEndedData | null
  isSimulated: boolean
  isSniped: boolean
  snipedInfo: SnipedInfo | null
  userBidStatus: 'highest' | 'outbid' | null
  highestBidderId: string | null
  isSubmitting: boolean
  /** Tăng 1 mỗi lần BE báo seller vừa sửa phiên (auction:updated): trang tải lại để lấy giá khởi điểm / bước giá mới */
  updateVersion: number
  placeBid: (amount: number, currentUserId?: string) => Promise<PlaceBidResult>
  syncAuctionData: (data: AuctionRoomSyncData) => void
}

interface JoinAuctionAck {
  ok?: boolean
  sessionId?: string
  auctionId?: string
  auctionCode?: string | null
  status?: string
  currentPrice?: number
  highestBidderId?: string | null
  serverTime?: string
  remainingSeconds?: number
  /** BE c928e97 */
  startsAt?: string | null
  endsAt?: string | null
}

/** auction:updated (BE c928e97): seller sửa phiên trước giờ mở */
interface AuctionUpdatedPayload {
  sessionId?: string
  auctionCode?: string | null
  status: string
  startPrice: number
  bidStep: number
  minNextBid: number
  startsAt: string | null
  endsAt: string | null
}

interface BidPlacedPayload {
  sessionId: string
  auctionCode?: string | null
  newPrice: number
  minNextBid?: number
  bidCount?: number
  bidderId?: string
  highestBidderId?: string
  bidderMaskedName: string
  bidTime: string
}

interface AuctionTickPayload {
  sessionId?: string
  remainingSeconds: number
}

interface AuctionSnipedPayload {
  sessionId?: string
  auctionCode?: string | null
  newEndTime: string
  extensionCount: number
  remainingExtensions?: number
  message: string
}

interface AuctionEndedPayload {
  sessionId?: string
  auctionCode?: string | null
  winnerId: string | null
  finalPrice: number | null
  status: string
}

const MASKED_NAMES = ['T***o', 'M***n', 'K***a', 'D***n', 'H***g', 'L***m', 'A***h', 'P***g', 'V***t', 'N***n']
const INITIAL_FALLBACK_PRICE = 1_500_000
const MOCK_STEP = 50_000
const SNIPE_EXTENSION_MS = 60_000

/** ISO → mốc ms; không có / sai định dạng → null */
const toMs = (iso?: string | null) => {
  if (!iso) return null
  const ms = new Date(iso).getTime()
  return Number.isNaN(ms) ? null : ms
}

const secondsBetween = (fromMs: number, toMsValue: number | null) =>
  toMsValue == null ? 0 : Math.max(0, Math.floor((toMsValue - fromMs) / 1000))

// Rời phòng trễ 1 giây. Effect chạy lại cho CÙNG phòng (đổi deps, StrictMode) thì huỷ lệnh rời.
// BE xử lý joinAuction / leaveAuction song song (mỗi lệnh đều tra DB trước), nên leave gửi ngay rồi join lại
// có thể tới đích SAU join: socket bị đá khỏi phòng, badge vẫn Connected mà không nhận giá mới nữa.
const LEAVE_DELAY_MS = 1000
const pendingLeaves = new Map<string, ReturnType<typeof setTimeout>>()

/** Lượt đặt giá có cùng số tiền đã nằm trong lịch sử (giá luôn tăng nên số tiền xác định 1 lượt) */
const hasBidAmount = (list: Bid[], amount: number) => list.some((bid) => bid.amount === amount)

/**
 * Hook quản lý phòng đấu giá thời gian thực (FE-307, FE-308, A2, A8).
 * Kết nối namespace /auction của Socket.IO theo UUID sessionId và gọi REST API /auctions/:id/bids.
 */
export function useAuctionRoom(
  sessionId: string,
  initialData?: AuctionRoomSyncData,
  currentUserId?: string
): AuctionRoomState {
  const isMockMode = import.meta.env.VITE_API_MODE === 'mock'

  const [socketConnected, setSocketConnected] = useState(false)
  const isConnected = isMockMode ? Boolean(sessionId) : socketConnected

  const [currentPrice, setCurrentPrice] = useState<number>(() => initialData?.currentPrice ?? INITIAL_FALLBACK_PRICE)
  const [winner, setWinner] = useState<AuctionEndedData | null>(null)

  // Đồng hồ tính theo MỐC GIỜ (không trừ dần từng giây): mỗi giây lấy lại Date.now() rồi so với startTime / endTime,
  // nên không bị trôi khi tab chạy nền hay khi render chậm. Mốc lấy từ dữ liệu trang; giờ mới từ BE / socket
  // (tải lại trang, chống bắn tỉa, tick) ghi đè lên. undefined = chưa ghi đè, dùng dữ liệu trang
  const [startOverrideMs, setStartOverrideMs] = useState<number | null | undefined>(undefined)
  const [endOverrideMs, setEndOverrideMs] = useState<number | null>(null)
  const startMs = startOverrideMs !== undefined ? startOverrideMs : toMs(initialData?.startTime)
  const endMs = endOverrideMs ?? toMs(initialData?.endTime)
  // Lệch giờ giữa máy người xem và server (serverTime trong ack joinAuction)
  const [skewMs, setSkewMs] = useState(0)
  const [clockMs, setClockMs] = useState(Date.now)
  const nowMs = clockMs + skewMs

  const phase: AuctionPhase = winner
    ? 'ENDED'
    : startMs != null && nowMs < startMs
      ? 'UPCOMING'
      : endMs != null && nowMs >= endMs
        ? 'ENDED'
        : 'LIVE'
  const startsInSeconds = phase === 'UPCOMING' ? secondsBetween(nowMs, startMs) : 0
  const remainingSeconds = phase === 'ENDED' ? 0 : secondsBetween(nowMs, endMs)
  const isFinished = phase === 'ENDED'
  const [bidHistory, setBidHistory] = useState<Bid[]>(() => initialData?.recentBids ?? [])
  const [highestBidderId, setHighestBidderId] = useState<string | null>(() => initialData?.highestBidderId ?? null)
  const [isSniped, setIsSniped] = useState(false)
  const [snipedInfo, setSnipedInfo] = useState<SnipedInfo | null>(null)
  const [userBidStatus, setUserBidStatus] = useState<'highest' | 'outbid' | null>(() => {
    if (currentUserId && initialData?.highestBidderId === currentUserId) return 'highest'
    return null
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [updateVersion, setUpdateVersion] = useState(0)

  const currentPriceRef = useRef(currentPrice)
  const remainingSecondsRef = useRef(remainingSeconds)
  const phaseRef = useRef(phase)
  const endMsRef = useRef(endMs)
  const skewMsRef = useRef(skewMs)
  const userBidStatusRef = useRef(userBidStatus)
  const currentUserIdRef = useRef(currentUserId)

  useEffect(() => {
    currentPriceRef.current = currentPrice
  }, [currentPrice])

  useEffect(() => {
    remainingSecondsRef.current = remainingSeconds
    phaseRef.current = phase
    endMsRef.current = endMs
    skewMsRef.current = skewMs
  }, [remainingSeconds, phase, endMs, skewMs])

  /** Gia hạn giờ kết thúc (chống bắn tỉa khi BE không gửi newEndTime, và giả lập ở mock) */
  const extendEnd = useCallback((byMs: number) => {
    setEndOverrideMs((prev) => (prev ?? endMsRef.current ?? Date.now()) + byMs)
  }, [])

  useEffect(() => {
    userBidStatusRef.current = userBidStatus
  }, [userBidStatus])

  useEffect(() => {
    currentUserIdRef.current = currentUserId
  }, [currentUserId])

  // Cập nhật khi có dữ liệu từ initialData hoặc API detail
  const syncAuctionData = useCallback((data: AuctionRoomSyncData) => {
    if (data.currentPrice != null) setCurrentPrice(data.currentPrice)
    // Seller sửa giờ (PATCH) rồi trang tải lại: lấy mốc mới, bỏ mốc cũ từ socket
    if (data.startTime !== undefined) setStartOverrideMs(toMs(data.startTime))
    if (data.endTime) setEndOverrideMs(toMs(data.endTime))
    setClockMs(Date.now())
    if (data.recentBids && data.recentBids.length > 0) setBidHistory(data.recentBids)
    if (data.highestBidderId !== undefined) {
      setHighestBidderId(data.highestBidderId)
      if (currentUserIdRef.current && data.highestBidderId === currentUserIdRef.current) {
        setUserBidStatus('highest')
      }
    }
  }, [])

  // Một bộ đếm duy nhất, không tạo lại mỗi giây. Hết phiên thì dừng; gia hạn / đổi giờ thì chạy lại.
  // Quay lại tab: cập nhật ngay (trình duyệt làm chậm bộ đếm của tab chạy nền)
  useEffect(() => {
    if (isFinished) return
    const tick = () => setClockMs(Date.now())
    const timer = setInterval(tick, 1000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [isFinished])

  // 1. MOCK MODE: Giả lập thời gian thực khi chạy mock
  useEffect(() => {
    if (!isMockMode || !sessionId) return

    let bidTimer: ReturnType<typeof setTimeout>
    const scheduleNextMockBid = () => {
      const delay = Math.floor(Math.random() * 6000) + 5000 // 5s -> 11s
      bidTimer = setTimeout(() => {
        // Phiên chưa mở: chưa có ai đặt giá, chờ lượt sau
        if (phaseRef.current === 'UPCOMING') return scheduleNextMockBid()
        if (phaseRef.current === 'LIVE') {
          const randomName = MASKED_NAMES[Math.floor(Math.random() * MASKED_NAMES.length)]
          const mockOtherUserId = 'mock-user-' + Math.floor(Math.random() * 100)
          const newPrice = currentPriceRef.current + MOCK_STEP

          setCurrentPrice(newPrice)
          setHighestBidderId(mockOtherUserId)
          setBidHistory((prev) => [
            {
              bidderMaskedName: randomName,
              amount: newPrice,
              bidTime: new Date().toISOString(),
              bidderId: mockOtherUserId,
            },
            ...prev,
          ])

          if (userBidStatusRef.current === 'highest') {
            setUserBidStatus('outbid')
          }

          if (remainingSecondsRef.current <= 60) {
            extendEnd(SNIPE_EXTENSION_MS)
            setIsSniped(true)
            setSnipedInfo({
              triggeredBySelf: false,
              extensionCount: 1,
            })
            setTimeout(() => setIsSniped(false), 5000)
          }

          scheduleNextMockBid()
        }
      }, delay)
    }

    scheduleNextMockBid()

    return () => {
      clearTimeout(bidTimer)
    }
  }, [isMockMode, sessionId, extendEnd])

  // 2. REAL MODE: Kết nối Socket.IO thật qua namespace /auction
  useEffect(() => {
    if (isMockMode || !sessionId) return

    const pendingLeave = pendingLeaves.get(sessionId)
    if (pendingLeave) {
      clearTimeout(pendingLeave)
      pendingLeaves.delete(sessionId)
    }

    auctionSocket.connect()

    // UUID phòng BE trả trong ack: sự kiện mang sessionId = UUID, auctionCode = mã phiên. Nhận cả 3 cách gọi
    let roomUuid: string | null = null
    const isThisRoom = (data: { sessionId?: string; auctionCode?: string | null }) =>
      !data.sessionId || data.sessionId === sessionId || data.sessionId === roomUuid || data.auctionCode === sessionId

    const onConnect = () => {
      setSocketConnected(true)
      // Gửi joinAuction kèm ack để nhận serverTime & remainingSeconds đồng bộ đồng hồ
      auctionSocket.emit(AUCTION_EVENTS.JOIN, { sessionId }, (ack?: JoinAuctionAck) => {
        if (ack && typeof ack === 'object' && ack.ok !== false) {
          roomUuid = ack.sessionId ?? ack.auctionId ?? roomUuid
          // Chỉ lấy giờ server để bù lệch đồng hồ máy. Không lấy ack.remainingSeconds: BE luôn tính tới endsAt,
          // kể cả lúc phiên chưa mở (khi đó cần đếm tới startTime); mốc giờ đã có từ GET /auctions/:id
          const serverMs = toMs(ack.serverTime)
          if (serverMs != null) setSkewMs(serverMs - Date.now())
          // BE mới trả kèm mốc giờ (c928e97): mới nhất, lấy luôn
          if (ack.startsAt !== undefined) setStartOverrideMs(toMs(ack.startsAt))
          const ackEndMs = toMs(ack.endsAt)
          if (ackEndMs != null) setEndOverrideMs(ackEndMs)
          if (ack.currentPrice != null && !Number.isNaN(ack.currentPrice)) {
            setCurrentPrice(ack.currentPrice)
          }
          if (ack.highestBidderId !== undefined) {
            setHighestBidderId(ack.highestBidderId)
            if (currentUserIdRef.current && ack.highestBidderId === currentUserIdRef.current) {
              setUserBidStatus('highest')
            }
          }
        }
      })
    }

    const onDisconnect = () => {
      setSocketConnected(false)
    }

    // Sự kiện khi có ai đó đặt giá thành công
    const onBidPlaced = (data: BidPlacedPayload) => {
      if (!isThisRoom(data)) return

      setCurrentPrice(data.newPrice)
      const leadingId = data.highestBidderId || data.bidderId || null
      if (leadingId) {
        setHighestBidderId(leadingId)
      }

      // Lượt của chính mình đã được thêm từ kết quả REST (hiện "You"): không thêm trùng
      setBidHistory((prev) =>
        hasBidAmount(prev, data.newPrice)
          ? prev
          : [
              {
                bidderMaskedName: data.bidderMaskedName,
                amount: data.newPrice,
                bidTime: data.bidTime,
                bidderId: leadingId || undefined,
              },
              ...prev,
            ],
      )

      const myId = currentUserIdRef.current
      if (leadingId && myId) {
        if (leadingId === myId) {
          setUserBidStatus('highest')
        } else {
          setUserBidStatus('outbid')
        }
      } else if (!data.bidderMaskedName.includes('You')) {
        if (userBidStatusRef.current === 'highest') {
          setUserBidStatus('outbid')
        }
      }
    }

    const onAuctionTick = (data: AuctionTickPayload) => {
      if (!isThisRoom(data)) return
      // Tick chỉ có khi phiên đang diễn ra: số giây tới giờ kết thúc theo đồng hồ server
      if (data.remainingSeconds != null && !Number.isNaN(data.remainingSeconds) && phaseRef.current === 'LIVE') {
        setEndOverrideMs(Date.now() + skewMsRef.current + Math.max(0, data.remainingSeconds) * 1000)
      }
    }

    // Chống bắn tỉa: gia hạn giờ kết thúc phiên
    const onAuctionSniped = (data: AuctionSnipedPayload) => {
      if (!isThisRoom(data)) return
      setIsSniped(true)
      setSnipedInfo({
        extensionCount: data.extensionCount,
        remainingExtensions: data.remainingExtensions,
        newEndTime: data.newEndTime,
      })
      const newEndMs = toMs(data.newEndTime)
      if (newEndMs != null) setEndOverrideMs(newEndMs)
      else extendEnd(SNIPE_EXTENSION_MS)
      setTimeout(() => setIsSniped(false), 6000)
    }

    // Phiên kết thúc
    const onAuctionEnded = (data: AuctionEndedPayload) => {
      if (!isThisRoom(data)) return
      setWinner({
        winnerId: data.winnerId,
        finalPrice: data.finalPrice,
        status: data.status,
      })
    }

    // Seller sửa giờ / giá trước khi mở phiên: cập nhật đồng hồ ngay, trang tải lại phần còn lại
    const onAuctionUpdated = (data: AuctionUpdatedPayload) => {
      if (!isThisRoom(data)) return
      setStartOverrideMs(toMs(data.startsAt))
      const newEndMs = toMs(data.endsAt)
      if (newEndMs != null) setEndOverrideMs(newEndMs)
      setClockMs(Date.now())
      setUpdateVersion((v) => v + 1)
    }

    auctionSocket.on('connect', onConnect)
    auctionSocket.on(AUCTION_EVENTS.UPDATED, onAuctionUpdated)
    auctionSocket.on('disconnect', onDisconnect)
    auctionSocket.on(AUCTION_EVENTS.BID_PLACED, onBidPlaced)
    auctionSocket.on(AUCTION_EVENTS.TICK, onAuctionTick)
    auctionSocket.on(AUCTION_EVENTS.SNIPED, onAuctionSniped)
    auctionSocket.on(AUCTION_EVENTS.ENDED, onAuctionEnded)

    if (auctionSocket.connected) {
      onConnect()
    }

    return () => {
      auctionSocket.off('connect', onConnect)
      auctionSocket.off(AUCTION_EVENTS.UPDATED, onAuctionUpdated)
      auctionSocket.off('disconnect', onDisconnect)
      auctionSocket.off(AUCTION_EVENTS.BID_PLACED, onBidPlaced)
      auctionSocket.off(AUCTION_EVENTS.TICK, onAuctionTick)
      auctionSocket.off(AUCTION_EVENTS.SNIPED, onAuctionSniped)
      auctionSocket.off(AUCTION_EVENTS.ENDED, onAuctionEnded)
      pendingLeaves.set(
        sessionId,
        setTimeout(() => {
          pendingLeaves.delete(sessionId)
          auctionSocket.emit(AUCTION_EVENTS.LEAVE, { sessionId })
        }, LEAVE_DELAY_MS),
      )
    }
  }, [isMockMode, sessionId, extendEnd])

  // Hàm đặt giá: Đặt giá CHỈ qua REST API, không emit socket placeBid
  const placeBid = useCallback(
    async (amount: number, activeUserId?: string): Promise<PlaceBidResult> => {
      if (amount <= currentPriceRef.current) {
        return {
          success: false,
          message: 'Your bid amount must be higher than the current price.',
          messageKey: 'console.errors.mustExceedCurrent',
        }
      }
      if (phaseRef.current === 'UPCOMING') {
        return {
          success: false,
          message: 'This auction has not started yet.',
          messageKey: 'console.errors.notStarted',
        }
      }
      if (phaseRef.current === 'ENDED') {
        return {
          success: false,
          message: 'This auction has already ended.',
          messageKey: 'console.errors.alreadyEnded',
        }
      }

      const uid = activeUserId || currentUserIdRef.current

      setIsSubmitting(true)
      try {
        if (isMockMode) {
          setCurrentPrice(amount)
          setUserBidStatus('highest')
          if (uid) setHighestBidderId(uid)
          setBidHistory((prev) => [
            {
              bidderMaskedName: 'You',
              amount,
              bidTime: new Date().toISOString(),
              bidderId: uid,
            },
            ...prev,
          ])

          if (remainingSecondsRef.current <= 60) {
            extendEnd(SNIPE_EXTENSION_MS)
            setIsSniped(true)
            setSnipedInfo({
              triggeredBySelf: true,
              extensionCount: 1,
            })
            setTimeout(() => setIsSniped(false), 5000)
          }

          return { success: true }
        }

        // Real Mode: Gọi REST API duy nhất
        const result = await auctionApi.placeBid(sessionId, amount)
        setCurrentPrice(result.amount)
        setUserBidStatus('highest')
        if (uid) setHighestBidderId(uid)
        // Socket bid:placed có thể tới trước: thay dòng đó bằng dòng "You"
        setBidHistory((prev) => [
          {
            bidderMaskedName: 'You',
            amount: result.amount,
            bidTime: result.bidTime,
            bidderId: uid,
          },
          ...prev.filter((bid) => bid.amount !== result.amount),
        ])

        return { success: true }
      } catch (err: unknown) {
        if (isApiError(err)) {
          if (err.errorCode === 'ALREADY_HIGHEST_BIDDER') {
            return {
              success: false,
              message: 'You are already the highest bidder for this auction.',
              messageKey: 'console.errors.alreadyHighest',
            }
          }

          if (err.errorCode === 'REPUTATION_TOO_LOW') {
            return {
              success: false,
              message: 'Your reputation score is too low to participate in this auction.',
              messageKey: 'console.errors.reputationTooLow',
            }
          }

          if (err.errorCode === 'CANNOT_BID_OWN_AUCTION') {
            return {
              success: false,
              message: 'You cannot bid on your own auction.',
              messageKey: 'console.errors.ownAuction',
            }
          }

          if (err.errorCode === 'BID_TOO_LOW') {
            const rawObj = err.data && typeof err.data === 'object' ? (err.data as Record<string, unknown>) : null
            const minNext = err.minNextBid ?? (rawObj as Record<string, unknown> | null)?.minNextBid
            const formatted = minNext != null && !Number.isNaN(Number(minNext)) ? formatVND(Number(minNext)) : ''
            return formatted
              ? {
                  success: false,
                  message: `Your bid must be at least ${formatted}.`,
                  messageKey: 'console.errors.minBidRequired',
                  messageParams: { min: formatted },
                }
              : {
                  success: false,
                  message: err.message,
                }
          }

          if (err.errorCode === 'AUCTION_OUTBID') {
            setUserBidStatus('outbid')
            return {
              success: false,
              message: 'You have been outbid by someone else!',
              messageKey: 'console.errors.outbid',
            }
          }

          return { success: false, message: err.message }
        }
        const apiError = toApiError(err)
        return apiError.message
          ? { success: false, message: apiError.message }
          : {
              success: false,
              message: 'Could not place bid, please try again.',
              messageKey: 'console.errors.submitFallback',
            }
      } finally {
        setIsSubmitting(false)
      }
    },
    [isMockMode, sessionId, extendEnd]
  )

  return {
    isConnected,
    currentPrice,
    bidHistory,
    phase,
    startsInSeconds,
    remainingSeconds,
    winner,
    isSimulated: isMockMode,
    isSniped,
    snipedInfo,
    userBidStatus,
    highestBidderId,
    isSubmitting,
    updateVersion,
    placeBid,
    syncAuctionData,
  }
}
