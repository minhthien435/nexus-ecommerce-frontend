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
  extensionCount?: number
  remainingExtensions?: number
}

export interface AuctionEndedData {
  winnerId: string | null
  finalPrice: number | null
  status: string
}

export interface AuctionRoomState {
  isConnected: boolean
  currentPrice: number
  bidHistory: Bid[]
  remainingSeconds: number
  winner: AuctionEndedData | null
  isSimulated: boolean
  isSniped: boolean
  snipedInfo: SnipedInfo | null
  userBidStatus: 'highest' | 'outbid' | null
  highestBidderId: string | null
  isSubmitting: boolean
  placeBid: (amount: number, currentUserId?: string) => Promise<{ success: boolean; message?: string }>
  syncAuctionData: (data: { currentPrice?: number; endTime?: string; recentBids?: Bid[]; highestBidderId?: string | null }) => void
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
const INITIAL_FALLBACK_SECONDS = 300

const getDiffSeconds = (endTimeStr?: string) => {
  if (!endTimeStr) return INITIAL_FALLBACK_SECONDS
  return Math.max(0, Math.floor((new Date(endTimeStr).getTime() - Date.now()) / 1000))
}

/**
 * Hook quản lý phòng đấu giá thời gian thực (FE-307, FE-308, A2, A8).
 * Kết nối namespace /auction của Socket.IO theo UUID sessionId và gọi REST API /auctions/:id/bids.
 */
export function useAuctionRoom(
  sessionId: string,
  initialData?: { currentPrice?: number; endTime?: string; recentBids?: Bid[]; highestBidderId?: string | null },
  currentUserId?: string
): AuctionRoomState {
  const isMockMode = import.meta.env.VITE_API_MODE === 'mock'

  const [socketConnected, setSocketConnected] = useState(false)
  const isConnected = isMockMode ? Boolean(sessionId) : socketConnected

  const [currentPrice, setCurrentPrice] = useState<number>(() => initialData?.currentPrice ?? INITIAL_FALLBACK_PRICE)
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => getDiffSeconds(initialData?.endTime))
  const [winner, setWinner] = useState<AuctionEndedData | null>(null)
  const [bidHistory, setBidHistory] = useState<Bid[]>(() => initialData?.recentBids ?? [])
  const [highestBidderId, setHighestBidderId] = useState<string | null>(() => initialData?.highestBidderId ?? null)
  const [isSniped, setIsSniped] = useState(false)
  const [snipedInfo, setSnipedInfo] = useState<SnipedInfo | null>(null)
  const [userBidStatus, setUserBidStatus] = useState<'highest' | 'outbid' | null>(() => {
    if (currentUserId && initialData?.highestBidderId === currentUserId) return 'highest'
    return null
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  const currentPriceRef = useRef(currentPrice)
  const remainingSecondsRef = useRef(remainingSeconds)
  const userBidStatusRef = useRef(userBidStatus)
  const currentUserIdRef = useRef(currentUserId)

  useEffect(() => {
    currentPriceRef.current = currentPrice
  }, [currentPrice])

  useEffect(() => {
    remainingSecondsRef.current = remainingSeconds
  }, [remainingSeconds])

  useEffect(() => {
    userBidStatusRef.current = userBidStatus
  }, [userBidStatus])

  useEffect(() => {
    currentUserIdRef.current = currentUserId
  }, [currentUserId])

  // Cập nhật khi có dữ liệu từ initialData hoặc API detail
  const syncAuctionData = useCallback(
    (data: { currentPrice?: number; endTime?: string; recentBids?: Bid[]; highestBidderId?: string | null }) => {
      if (data.currentPrice != null) setCurrentPrice(data.currentPrice)
      if (data.endTime) setRemainingSeconds(getDiffSeconds(data.endTime))
      if (data.recentBids && data.recentBids.length > 0) setBidHistory(data.recentBids)
      if (data.highestBidderId !== undefined) {
        setHighestBidderId(data.highestBidderId)
        if (currentUserIdRef.current && data.highestBidderId === currentUserIdRef.current) {
          setUserBidStatus('highest')
        }
      }
      if (data.endTime && new Date(data.endTime) <= new Date()) {
        setRemainingSeconds(0)
      }
    },
    []
  )

  // Đếm lùi tự nhiên mỗi giây nếu remainingSeconds > 0
  useEffect(() => {
    if (remainingSeconds <= 0) return
    const interval = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [remainingSeconds])

  // 1. MOCK MODE: Giả lập thời gian thực khi chạy mock
  useEffect(() => {
    if (!isMockMode || !sessionId) return

    let bidTimer: ReturnType<typeof setTimeout>
    const scheduleNextMockBid = () => {
      const delay = Math.floor(Math.random() * 6000) + 5000 // 5s -> 11s
      bidTimer = setTimeout(() => {
        if (remainingSecondsRef.current > 0) {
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
            setRemainingSeconds((prev) => prev + 60)
            setIsSniped(true)
            setSnipedInfo({
              message: 'Auction extended by 60 seconds due to a last-minute bid!',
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
  }, [isMockMode, sessionId])

  // 2. REAL MODE: Kết nối Socket.IO thật qua namespace /auction
  useEffect(() => {
    if (isMockMode || !sessionId) return

    auctionSocket.connect()

    const onConnect = () => {
      setSocketConnected(true)
      // Gửi joinAuction kèm ack để nhận serverTime & remainingSeconds đồng bộ đồng hồ
      auctionSocket.emit(AUCTION_EVENTS.JOIN, { sessionId }, (ack?: JoinAuctionAck) => {
        if (ack && typeof ack === 'object' && ack.ok !== false) {
          if (ack.remainingSeconds != null && !Number.isNaN(ack.remainingSeconds)) {
            setRemainingSeconds(Math.max(0, ack.remainingSeconds))
          }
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
      if (data.sessionId && data.sessionId !== sessionId) return

      setCurrentPrice(data.newPrice)
      const leadingId = data.highestBidderId || data.bidderId || null
      if (leadingId) {
        setHighestBidderId(leadingId)
      }

      setBidHistory((prev) => [
        {
          bidderMaskedName: data.bidderMaskedName,
          amount: data.newPrice,
          bidTime: data.bidTime,
          bidderId: leadingId || undefined,
        },
        ...prev,
      ])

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
      if (data.sessionId && data.sessionId !== sessionId) return
      if (data.remainingSeconds != null && !Number.isNaN(data.remainingSeconds)) {
        setRemainingSeconds(Math.max(0, data.remainingSeconds))
      }
    }

    // Chống bắn tỉa: gia hạn giờ kết thúc phiên
    const onAuctionSniped = (data: AuctionSnipedPayload) => {
      if (data.sessionId && data.sessionId !== sessionId) return
      setIsSniped(true)
      setSnipedInfo({
        message: data.message || 'Auction extended due to anti-snipe protection!',
        extensionCount: data.extensionCount,
        remainingExtensions: data.remainingExtensions,
        newEndTime: data.newEndTime,
      })
      if (data.newEndTime) {
        setRemainingSeconds(getDiffSeconds(data.newEndTime))
      } else {
        setRemainingSeconds((prev) => prev + 60)
      }
      setTimeout(() => setIsSniped(false), 6000)
    }

    // Phiên kết thúc
    const onAuctionEnded = (data: AuctionEndedPayload) => {
      if (data.sessionId && data.sessionId !== sessionId) return
      setWinner({
        winnerId: data.winnerId,
        finalPrice: data.finalPrice,
        status: data.status,
      })
      setRemainingSeconds(0)
    }

    auctionSocket.on('connect', onConnect)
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
      auctionSocket.off('disconnect', onDisconnect)
      auctionSocket.off(AUCTION_EVENTS.BID_PLACED, onBidPlaced)
      auctionSocket.off(AUCTION_EVENTS.TICK, onAuctionTick)
      auctionSocket.off(AUCTION_EVENTS.SNIPED, onAuctionSniped)
      auctionSocket.off(AUCTION_EVENTS.ENDED, onAuctionEnded)
      auctionSocket.emit(AUCTION_EVENTS.LEAVE, { sessionId })
    }
  }, [isMockMode, sessionId])

  // Hàm đặt giá: Đặt giá CHỈ qua REST API, không emit socket placeBid
  const placeBid = useCallback(
    async (amount: number, activeUserId?: string): Promise<{ success: boolean; message?: string }> => {
      if (amount <= currentPriceRef.current) {
        return { success: false, message: 'Your bid amount must be higher than the current price.' }
      }
      if (remainingSecondsRef.current <= 0) {
        return { success: false, message: 'This auction has already ended.' }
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
            setRemainingSeconds((prev) => prev + 60)
            setIsSniped(true)
            setSnipedInfo({
              message: 'You triggered anti-snipe protection! Auction extended by 60 seconds.',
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
        setBidHistory((prev) => [
          {
            bidderMaskedName: 'You',
            amount: result.amount,
            bidTime: result.bidTime,
            bidderId: uid,
          },
          ...prev,
        ])

        return { success: true }
      } catch (err: unknown) {
        if (isApiError(err)) {
          if (err.errorCode === 'ALREADY_HIGHEST_BIDDER') {
            return {
              success: false,
              message: 'You are already the highest bidder for this auction.',
            }
          }

          if (err.errorCode === 'REPUTATION_TOO_LOW') {
            return {
              success: false,
              message: 'Your reputation score is too low to participate in this auction.',
            }
          }

          if (err.errorCode === 'CANNOT_BID_OWN_AUCTION') {
            return {
              success: false,
              message: 'You cannot bid on your own auction.',
            }
          }

          if (err.errorCode === 'BID_TOO_LOW') {
            const rawObj = err.data && typeof err.data === 'object' ? (err.data as Record<string, unknown>) : null
            const minNext = err.minNextBid ?? (rawObj as Record<string, unknown> | null)?.minNextBid
            const formatted = minNext != null && !Number.isNaN(Number(minNext)) ? formatVND(Number(minNext)) : ''
            return {
              success: false,
              message: formatted ? `Your bid must be at least ${formatted}.` : err.message,
            }
          }

          if (err.errorCode === 'AUCTION_OUTBID') {
            setUserBidStatus('outbid')
            return {
              success: false,
              message: 'You have been outbid by someone else!',
            }
          }

          return { success: false, message: err.message }
        }
        const apiError = toApiError(err)
        return { success: false, message: apiError.message || 'Could not place bid, please try again.' }
      } finally {
        setIsSubmitting(false)
      }
    },
    [isMockMode, sessionId]
  )

  return {
    isConnected,
    currentPrice,
    bidHistory,
    remainingSeconds,
    winner,
    isSimulated: isMockMode,
    isSniped,
    snipedInfo,
    userBidStatus,
    highestBidderId,
    isSubmitting,
    placeBid,
    syncAuctionData,
  }
}
