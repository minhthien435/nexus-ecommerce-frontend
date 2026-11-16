// Tên sự kiện Socket.IO namespace /auction theo hợp đồng BE Sprint 3.2 (kế hoạch BE 23/10, mục 4.2).
// Hook useAuctionRoom (FE-210) còn dùng tên cũ joinRoom / bidPlaced...; đổi sang đây ở FE-306.
export const AUCTION_EVENTS = {
  /** Client → Server: { sessionId } */
  JOIN: 'joinAuction',
  /** Client → Server: { sessionId } */
  LEAVE: 'leaveAuction',
  /** Client → Server: { sessionId, amount } */
  PLACE_BID: 'placeBid',
  /** Server → Client: { sessionId, newPrice, bidderMaskedName, bidTime } */
  BID_PLACED: 'bid:placed',
  /** Server → Client: { sessionId, remainingSeconds } */
  TICK: 'auction:tick',
  /** Server → Client: { sessionId, newEndTime, message, extensionCount } (gia hạn 60s, tối đa 10 lần) */
  SNIPED: 'auction:sniped',
  /** Server → Client: { sessionId, winnerId, finalPrice } */
  ENDED: 'auction:ended',
  /** Server → Client khi seller sửa phiên (PATCH, BE c928e97): { sessionId, status, startPrice, bidStep, minNextBid, startsAt, endsAt } */
  UPDATED: 'auction:updated',
} as const
