import { useState, useEffect, useRef, useCallback } from 'react'
import { auctionSocket } from '@/api/socket'
import { http } from '@/api/client/http'
import { ENDPOINTS } from '@/api/endpoints'

export interface Bid {
  bidderMaskedName: string // e.g., "T***o"
  amount: number
  bidTime: string
}

export interface AuctionRoomState {
  isConnected: boolean
  currentPrice: number
  bidHistory: Bid[]
  remainingSeconds: number
  winner: { winnerId: string; finalPrice: number } | null
  isSimulated: boolean
  placeBid: (amount: number) => void
}

interface BidPlacedEvent {
  sessionId: string
  newPrice: number
  bidderMaskedName: string
  bidTime: string
}

interface AuctionTickEvent {
  remainingSeconds: number
}

interface AuctionEndedEvent {
  winnerId: string
  finalPrice: number
}

const MASKED_NAMES = ['T***o', 'M***n', 'K***a', 'D***n', 'H***g', 'L***m', 'A***h', 'P***g', 'V***t', 'N***n']
const INITIAL_MOCK_PRICE = 1_500_000
const MOCK_STEP = 50_000
const INITIAL_MOCK_SECONDS = 300 // 5 phút

const INITIAL_MOCK_HISTORY: Bid[] = [
  {
    bidderMaskedName: 'H***g',
    amount: INITIAL_MOCK_PRICE - MOCK_STEP * 2,
    bidTime: '2026-10-16T16:40:00.000Z',
  },
  {
    bidderMaskedName: 'M***n',
    amount: INITIAL_MOCK_PRICE - MOCK_STEP,
    bidTime: '2026-10-16T16:42:00.000Z',
  },
  {
    bidderMaskedName: 'K***a',
    amount: INITIAL_MOCK_PRICE,
    bidTime: '2026-10-16T16:44:30.000Z',
  },
]

/**
 * Hook quản lý phòng đấu giá thời gian thực [FE-210].
 * Hỗ trợ tự động giả lập (Mock Mode) khi import.meta.env.VITE_API_MODE === 'mock'
 * để phục vụ dựng và test giao diện cho task FE-212 khi chưa có Backend.
 */
export function useAuctionRoom(sessionId: string): AuctionRoomState {
  const isMockMode = import.meta.env.VITE_API_MODE === 'mock'

  const [socketConnected, setSocketConnected] = useState(false)
  const isConnected = isMockMode ? Boolean(sessionId) : socketConnected

  const [currentPrice, setCurrentPrice] = useState(INITIAL_MOCK_PRICE)
  const [remainingSeconds, setRemainingSeconds] = useState(INITIAL_MOCK_SECONDS)
  const [winner, setWinner] = useState<{ winnerId: string; finalPrice: number } | null>(null)
  const [bidHistory, setBidHistory] = useState<Bid[]>(INITIAL_MOCK_HISTORY)

  // Senior Pattern: Dùng useRef chống Stale Closure trong các callback timer & socket
  const currentPriceRef = useRef(currentPrice)
  const remainingSecondsRef = useRef(remainingSeconds)

  useEffect(() => {
    currentPriceRef.current = currentPrice
  }, [currentPrice])

  useEffect(() => {
    remainingSecondsRef.current = remainingSeconds
  }, [remainingSeconds])

  // ─────────────────────────────────────────────────────────────
  // 1. MOCK MODE: Giả lập thời gian thực khi chưa có Backend
  // ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isMockMode || !sessionId) return

    let localSeconds = INITIAL_MOCK_SECONDS

    // Giả lập đếm ngược mỗi giây (auctionTick)
    const tickTimer = setInterval(() => {
      localSeconds -= 1
      if (localSeconds <= 0) {
        clearInterval(tickTimer)
        setRemainingSeconds(0)
        setWinner({
          winnerId: 'winner-mock-uuid',
          finalPrice: currentPriceRef.current,
        })
      } else {
        setRemainingSeconds(localSeconds)
      }
    }, 1000)

    // Giả lập người khác đặt giá ngẫu nhiên mỗi 4 - 8 giây (bidPlaced)
    let bidTimer: ReturnType<typeof setTimeout>

    const scheduleNextMockBid = () => {
      const delay = Math.floor(Math.random() * 4000) + 4000 // 4000ms -> 8000ms
      bidTimer = setTimeout(() => {
        if (remainingSecondsRef.current > 0) {
          const randomName = MASKED_NAMES[Math.floor(Math.random() * MASKED_NAMES.length)]
          const newPrice = currentPriceRef.current + MOCK_STEP

          setCurrentPrice(newPrice)
          setBidHistory((prev) => [
            {
              bidderMaskedName: randomName,
              amount: newPrice,
              bidTime: new Date().toISOString(),
            },
            ...prev,
          ])

          // Senior Pattern: Sniper Protection - nếu còn dưới 30s thì tự gia hạn thêm 30s
          if (remainingSecondsRef.current < 30) {
            localSeconds += 30
            setRemainingSeconds(localSeconds)
          }

          scheduleNextMockBid()
        }
      }, delay)
    }

    scheduleNextMockBid()

    return () => {
      clearInterval(tickTimer)
      clearTimeout(bidTimer)
    }
  }, [isMockMode, sessionId])

  // ─────────────────────────────────────────────────────────────
  // 2. REAL MODE: Kết nối Socket.IO thật theo API doc §7.1
  // ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (isMockMode || !sessionId) return

    auctionSocket.connect()

    const onConnect = () => {
      setSocketConnected(true)
      // Client -> Server: Tham gia phòng theo API doc §7.1
      auctionSocket.emit('joinRoom', { sessionId })
    }

    const onDisconnect = () => {
      setSocketConnected(false)
    }

    // Server -> Client: Nhận thông báo có giá thầu mới theo API doc §7.1
    const onBidPlaced = (data: BidPlacedEvent) => {
      if (data.sessionId === sessionId) {
        setCurrentPrice(data.newPrice)
        setBidHistory((prev) => [
          {
            bidderMaskedName: data.bidderMaskedName,
            amount: data.newPrice,
            bidTime: data.bidTime,
          },
          ...prev,
        ])
      }
    }

    // Server -> Client: Đếm ngược thời gian kết thúc theo API doc §7.1
    const onAuctionTick = (data: AuctionTickEvent) => {
      setRemainingSeconds(data.remainingSeconds)
    }

    // Server -> Client: Kết thúc phiên đấu giá theo API doc §7.1
    const onAuctionEnded = (data: AuctionEndedEvent) => {
      setWinner({
        winnerId: data.winnerId,
        finalPrice: data.finalPrice,
      })
      setRemainingSeconds(0)
    }

    auctionSocket.on('connect', onConnect)
    auctionSocket.on('disconnect', onDisconnect)
    auctionSocket.on('bidPlaced', onBidPlaced)
    auctionSocket.on('auctionTick', onAuctionTick)
    auctionSocket.on('auctionEnded', onAuctionEnded)

    if (auctionSocket.connected) {
      onConnect()
    }

    return () => {
      auctionSocket.off('connect', onConnect)
      auctionSocket.off('disconnect', onDisconnect)
      auctionSocket.off('bidPlaced', onBidPlaced)
      auctionSocket.off('auctionTick', onAuctionTick)
      auctionSocket.off('auctionEnded', onAuctionEnded)
      auctionSocket.emit('leaveRoom', { sessionId })
      auctionSocket.disconnect()
    }
  }, [isMockMode, sessionId])

  // Hàm đặt giá (placeBid)
  const placeBid = useCallback(
    (amount: number) => {
      if (amount <= currentPriceRef.current || remainingSecondsRef.current <= 0) return

      if (isMockMode) {
        // Mock: lập tức cập nhật giá và lịch sử bid của chính người dùng
        setCurrentPrice(amount)
        setBidHistory((prev) => [
          {
            bidderMaskedName: 'You (B***r)',
            amount,
            bidTime: new Date().toISOString(),
          },
          ...prev,
        ])
        // Sniper Protection cho chính người dùng đặt giá ở những giây cuối
        if (remainingSecondsRef.current < 30) {
          setRemainingSeconds((prev) => prev + 30)
        }
      } else {
        // Real Mode:
        // 1. Gọi HTTP POST theo API doc §5.2.3: POST /api/v1/auction/sessions/:sessionId/bids
        //    Request Body: { "bidAmount": amount }
        http
          .post(ENDPOINTS.auction.bids(sessionId), { bidAmount: amount })
          .catch(() => {
            // 2. Fallback phát socket.emit('placeBid') nếu Backend gateway cho phép đặt qua WebSocket
            auctionSocket.emit('placeBid', { sessionId, amount })
          })
      }
    },
    [isMockMode, sessionId],
  )

  return {
    isConnected,
    currentPrice,
    bidHistory,
    remainingSeconds,
    winner,
    isSimulated: isMockMode,
    placeBid,
  }
}
