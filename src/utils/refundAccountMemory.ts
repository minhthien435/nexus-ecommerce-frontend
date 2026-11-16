// Nhớ tài khoản nhận hoàn tiền trên trình duyệt của người mua để lần sau khỏi nhập lại.
// BE chưa có chỗ lưu tài khoản ngân hàng trong hồ sơ, và GET đơn hàng chỉ trả số tài khoản đã che (****1234),
// nên không lấy lại được từ BE. Lưu riêng theo từng người dùng; người mua tự bỏ chọn "Remember" hoặc bấm "Forget" để xoá.

export interface RememberedRefundAccount {
  bankName: string
  accountNumber: string
  accountHolderName: string
}

const keyOf = (userId: string) => `nexus:refund-account:${userId}`

export function loadRefundAccount(userId: string | null | undefined): RememberedRefundAccount | null {
  if (!userId) return null
  try {
    const raw = localStorage.getItem(keyOf(userId))
    if (!raw) return null
    const value = JSON.parse(raw) as Partial<RememberedRefundAccount>
    if (!value.bankName || !value.accountNumber || !value.accountHolderName) return null
    return { bankName: value.bankName, accountNumber: value.accountNumber, accountHolderName: value.accountHolderName }
  } catch {
    // localStorage bị chặn (ẩn danh) hoặc dữ liệu hỏng: coi như chưa lưu
    return null
  }
}

export function saveRefundAccount(userId: string | null | undefined, account: RememberedRefundAccount) {
  if (!userId) return
  try {
    localStorage.setItem(keyOf(userId), JSON.stringify(account))
  } catch {
    // bỏ qua: không lưu được thì lần sau nhập lại
  }
}

export function forgetRefundAccount(userId: string | null | undefined) {
  if (!userId) return
  try {
    localStorage.removeItem(keyOf(userId))
  } catch {
    // bỏ qua
  }
}

/** "MB Bank ****6789" */
export const describeRefundAccount = (account: RememberedRefundAccount) =>
  `${account.bankName} ****${account.accountNumber.slice(-4)}`
