import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  clearAiConversation,
  createNewAiConversation,
  getAiConversationMessages,
  getOrCreateAiConversation,
  sendAdminAiMessage,
  type AiChatMessage,
} from '../../services/admin/aiAssistant.service'

const QUICK_CHIPS = [
  {
    label: 'Quy trình duyệt ứng viên',
    prompt: 'Hướng dẫn quy trình duyệt ứng viên và cấp tài khoản nhân viên trên hệ thống?',
  },
  {
    label: 'Chính sách thưởng phạt',
    prompt: 'Chính sách thưởng hoàn thành ca và quy tắc phạt quên đơn / vi phạm của nhân viên như thế nào?',
  },
  {
    label: 'Xử lý đơn có sự cố',
    prompt: 'Khi đơn đặt dịch vụ gặp sự cố hoặc khách yêu cầu hủy đơn và hoàn tiền thì xử lý thế nào?',
  },
  {
    label: 'Kiểm tra kho tri thức AI',
    prompt: 'Hệ thống hiện có những dịch vụ và ưu đãi nào trong danh mục và kho tri thức AI?',
  },
]

const WELCOME_MESSAGE: AiChatMessage = {
  id: 'welcome-msg',
  role: 'ASSISTANT',
  content:
    'Xin chào Quản trị viên! Mình là **Trợ lý AI CleanMaster** (kết nối Ollama + RAG).\n\nBạn có thể hỏi mình về danh mục dịch vụ, ưu đãi, chính sách vận hành hoặc chọn nhanh một gợi ý bên dưới.',
  createdAt: new Date().toISOString(),
}

function renderFormattedContent(text: string) {
  const lines = text.split('\n')
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g)
    return (
      <span key={lineIdx} className="block min-h-[1.25rem]">
        {parts.map((part, partIdx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={partIdx} className="font-semibold">
                {part.slice(2, -2)}
              </strong>
            )
          }
          return <span key={partIdx}>{part}</span>
        })}
      </span>
    )
  })
}

export default function AdminAiAssistant() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [conversationId, setConversationId] = useState<number | null>(null)
  const [messages, setMessages] = useState<AiChatMessage[]>([WELCOME_MESSAGE])
  const [input, setInput] = useState('')
  const [thinking, setThinking] = useState(false)
  const [initializing, setInitializing] = useState(false)
  const initializedRef = useRef(false)
  const messagesEndRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLTextAreaElement | null>(null)

  // Tự cuộn xuống tin nhắn mới nhất
  useEffect(() => {
    if (!open) return
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, thinking, open])

  // Focus ô nhập khi mở khung chat
  useEffect(() => {
    if (open) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 60)
      return () => window.clearTimeout(timer)
    }
  }, [open])

  // Khởi tạo / nạp lịch sử hội thoại lần đầu mở widget
  useEffect(() => {
    if (!open || initializedRef.current) return
    initializedRef.current = true
    let active = true
    setInitializing(true)

    void (async () => {
      try {
        const id = await getOrCreateAiConversation()
        if (!active) return
        setConversationId(id)
        const history = await getAiConversationMessages(id)
        if (!active) return
        if (history.length > 0) {
          setMessages([WELCOME_MESSAGE, ...history])
        }
      } catch {
        // Nếu Backend chưa mở quyền ADMIN hoặc Ollama chưa bật, giữ nguyên lời chào mặc định
      } finally {
        if (active) setInitializing(false)
      }
    })()

    return () => {
      active = false
    }
  }, [open])

  const handleSend = async (promptText?: string) => {
    const text = (promptText ?? input).trim()
    if (!text || thinking) return

    const userMessage: AiChatMessage = {
      id: `user-${Date.now()}`,
      role: 'USER',
      content: text,
      createdAt: new Date().toISOString(),
    }

    setMessages((prev) => [...prev, userMessage])
    if (!promptText) setInput('')
    setThinking(true)

    try {
      const result = await sendAdminAiMessage(conversationId, text)
      if (result.conversationId) {
        setConversationId(result.conversationId)
      }
      setMessages((prev) => [...prev, result.reply])
    } finally {
      setThinking(false)
    }
  }

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault()
    void handleSend()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void handleSend()
    }
  }

  const handleResetConversation = async () => {
    if (thinking) return
    setMessages([WELCOME_MESSAGE])
    setInput('')
    if (!conversationId) return
    try {
      await clearAiConversation(conversationId)
    } catch {
      try {
        const newId = await createNewAiConversation()
        setConversationId(newId)
      } catch {
        // Ignore if offline
      }
    }
  }

  const showQuickChips = messages.length <= 1 && !thinking

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {/* Chat Popover Panel */}
      {open && (
        <section
          role="dialog"
          aria-label="Trợ lý AI Quản trị CleanMaster"
          className="mb-3 flex h-[520px] max-h-[calc(100vh-6rem)] w-[380px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          {/* Header */}
          <header className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-4 py-3.5 text-white">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-xs font-bold text-white shadow-xs">
                AI
              </span>
              <div>
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-bold leading-tight">
                    Trợ lý AI Quản trị
                  </h2>
                  <span className="inline-flex items-center rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                    Ollama · RAG
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Tra cứu nghiệp vụ & điều hướng nhanh
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={thinking}
                onClick={() => void handleResetConversation()}
                title="Làm mới hội thoại"
                aria-label="Làm mới hội thoại"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-white disabled:opacity-40"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Thu nhỏ"
                aria-label="Thu nhỏ khung chat"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-white"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
          </header>

          {/* Messages Body */}
          <div className="flex-1 space-y-3.5 overflow-y-auto bg-slate-50/70 p-4">
            {initializing && (
              <p className="text-center text-[11px] text-slate-400">
                Đang đồng bộ phiên hội thoại AI…
              </p>
            )}

            {messages.map((msg) => {
              const isUser = msg.role === 'USER'
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs ${
                      isUser
                        ? 'rounded-br-xs bg-slate-900 text-white'
                        : 'rounded-bl-xs border border-slate-200 bg-white text-slate-800'
                    }`}
                  >
                    {renderFormattedContent(msg.content)}
                  </div>

                  {/* Smart Shortcuts below Assistant Reply */}
                  {!isUser && msg.shortcuts && msg.shortcuts.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {msg.shortcuts.map((shortcut) => (
                        <button
                          key={shortcut.path}
                          type="button"
                          onClick={() => navigate(shortcut.path)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50/90 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 shadow-2xs transition hover:border-emerald-300 hover:bg-emerald-100"
                        >
                          <span>{shortcut.label}</span>
                          <span aria-hidden="true">→</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}

            {/* Quick Suggestion Chips when conversation is fresh */}
            {showQuickChips && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-semibold text-slate-400">
                  Gợi ý tra cứu nhanh:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_CHIPS.map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => void handleSend(chip.prompt)}
                      className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 shadow-2xs transition hover:border-emerald-300 hover:bg-emerald-50/60 hover:text-emerald-800"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Thinking Indicator */}
            {thinking && (
              <div
                role="status"
                className="flex items-center gap-2.5 rounded-2xl rounded-bl-xs border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-600 shadow-2xs w-fit"
              >
                <span className="flex items-center gap-1">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-600 [animation-delay:-0.25s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-600 [animation-delay:-0.12s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-600" />
                </span>
                <span className="font-medium text-slate-500">
                  Trợ lý AI đang suy nghĩ...
                </span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Footer */}
          <form
            onSubmit={handleFormSubmit}
            className="border-t border-slate-200 bg-white p-3"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                disabled={thinking}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Hỏi về quy trình, dịch vụ, đơn hàng..."
                className="max-h-24 min-h-[38px] flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100 disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={thinking || !input.trim()}
                aria-label="Gửi tin nhắn"
                className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-2xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m22 2-7 20-4-9-9-4Z" />
                  <path d="M22 2 11 13" />
                </svg>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={open ? 'Đóng trợ lý AI' : 'Mở trợ lý AI Quản trị'}
        className={`group flex h-13 items-center gap-2.5 rounded-full px-4 text-white shadow-lg transition-all duration-200 hover:shadow-xl active:scale-95 ${
          open
            ? 'bg-slate-800 hover:bg-slate-900'
            : 'bg-slate-900 ring-2 ring-emerald-500/30 hover:bg-emerald-700'
        }`}
      >
        <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-[11px] font-extrabold text-white">
          AI
          {!open && (
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-300 ring-2 ring-slate-900" />
          )}
        </span>
        <span className="pr-1 text-xs font-bold tracking-wide">
          {open ? 'Thu nhỏ AI' : 'Trợ lý AI'}
        </span>
      </button>
    </div>
  )
}
