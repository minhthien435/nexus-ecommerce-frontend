// Mock trợ lý AI trả lời theo context.language giống BE (bd66053), để FE chạy mock vẫn thấy đúng ngôn ngữ
import { describe, expect, it, vi } from 'vitest'

vi.mock('./store', () => ({ mockDelay: async () => {}, resource: () => ({ all: async () => [] }) }))

const { sendAiMessage } = await import('./ai.mock')

describe('ai.mock: context.language', () => {
  it("language 'en' → câu trả lời và gợi ý tiếng Anh", async () => {
    const reply = await sendAiMessage({ sessionId: 's1', message: 'Best sellers this month', context: { language: 'en' } })
    expect(reply.reply).toContain('best sellers')
    expect(reply.suggestions).toContain('Anything under 500k?')
    expect(reply.products.length).toBeGreaterThan(0)
  })

  it('không gửi language → tiếng Việt như trước', async () => {
    const reply = await sendAiMessage({ sessionId: 's1', message: 'Sản phẩm bán chạy tháng này' })
    expect(reply.reply).toContain('sản phẩm bán chạy nhất')
    expect(reply.suggestions).toContain('Mẫu nào dưới 500k?')
  })
})
