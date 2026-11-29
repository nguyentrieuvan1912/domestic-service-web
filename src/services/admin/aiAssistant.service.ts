import axiosClient from '../../api/axiosClient'
import { searchKnowledge } from '../../api/knowledge'

export interface AiShortcut {
  label: string
  path: string
}

export interface AiChatMessage {
  id: string
  role: 'USER' | 'ASSISTANT'
  content: string
  createdAt: string
  shortcuts?: AiShortcut[]
  isFallback?: boolean
}

interface RawConversation {
  id: number
  status?: string
  createdAt?: string
  updatedAt?: string
}

interface RawMessage {
  id: number | string
  role: 'USER' | 'ASSISTANT' | 'SYSTEM'
  content: string
  createdAt?: string
}

interface SendMessageResponse {
  id: number
  messages?: RawMessage[]
}

const CHAT_TIMEOUT_MS = 60000

const SHORTCUT_RULES: { keywords: string[]; label: string; path: string }[] = [
  {
    keywords: ['don hang', 'don dat', 'booking', 'dieu phoi', 'su co don', 'huy don'],
    label: 'Đi tới trang Đơn đặt dịch vụ',
    path: '/admin/bookings',
  },
  {
    keywords: ['ung vien', 'tuyen dung', 'phong van', 'hoc viec', 'kanban'],
    label: 'Đi tới trang Ứng viên tuyển dụng',
    path: '/admin/candidates',
  },
  {
    keywords: ['nhan vien', 'staff', 'kpi', 'cap tai khoan', 'vung hoat dong'],
    label: 'Đi tới trang Quản lý nhân viên',
    path: '/admin/staff',
  },
  {
    keywords: ['khach hang', 'customer', 'chi tieu', 'khoa tai khoan khach'],
    label: 'Đi tới trang Quản lý khách hàng',
    path: '/admin/customers',
  },
  {
    keywords: ['dich vu', 'goi dich vu', 'danh muc', 'addon', 'tien ich bo sung', 'banner'],
    label: 'Đi tới trang Quản lý dịch vụ',
    path: '/admin/services',
  },
  {
    keywords: ['khuyen mai', 'voucher', 'ma giam gia', 'uu dai', 'promotion'],
    label: 'Đi tới trang Quản lý khuyến mãi',
    path: '/admin/promotions',
  },
  {
    keywords: ['doanh thu', 'thong ke', 'bao cao', 'bieu do', 'analytics'],
    label: 'Đi tới trang Thống kê & Báo cáo',
    path: '/admin/analytics',
  },
  {
    keywords: ['tai chinh', 'giao dich', 'rut tien', 'nap tien', 'doi soat', 'hoa don'],
    label: 'Đi tới trang Tài chính & Giao dịch',
    path: '/admin/transactions',
  },
  {
    keywords: ['danh gia', 'ho tro', 'khieu nai', 'kiem duyet', 'cong dong', 'review'],
    label: 'Đi tới trang Đánh giá & Hỗ trợ',
    path: '/admin/reviews',
  },
  {
    keywords: ['bai viet', 'blog', 'studio', 'tin tuc'],
    label: 'Đi tới trang Bài viết & Studio',
    path: '/admin/blog',
  },
  {
    keywords: ['thuong', 'phat', 'ky luat', 'vi pham', 'quen don', 'discipline'],
    label: 'Đi tới trang Thưởng & Phạt',
    path: '/admin/discipline',
  },
  {
    keywords: ['tri thuc', 'rag', 'tai lieu ai', 'lap chi muc', 'knowledge', 'ollama'],
    label: 'Đi tới trang Tri thức trợ lý AI',
    path: '/admin/knowledge',
  },
  {
    keywords: ['tong quan', 'dashboard'],
    label: 'Đi tới trang Tổng quan',
    path: '/admin/dashboard',
  },
]

function normalizeVi(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
}

export function detectAdminShortcuts(userText: string, replyText = ''): AiShortcut[] {
  const combined = `${normalizeVi(userText)} ${normalizeVi(replyText)}`
  const matched: AiShortcut[] = []

  for (const rule of SHORTCUT_RULES) {
    if (rule.keywords.some((kw) => combined.includes(kw))) {
      matched.push({ label: rule.label, path: rule.path })
    }
    if (matched.length >= 2) break
  }

  return matched
}

function makeClientKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `admin-ai-${crypto.randomUUID()}`
  }
  return `admin-ai-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

/**
 * Lấy hoặc khởi tạo hội thoại AI trên ai-assistant-service
 */
export async function getOrCreateAiConversation(): Promise<number> {
  const list = (await axiosClient.get('/ai-assistant/conversations', {
    timeout: CHAT_TIMEOUT_MS,
  })) as unknown as RawConversation[]

  if (Array.isArray(list) && list.length > 0 && typeof list[0]?.id === 'number') {
    return list[0].id
  }

  const created = (await axiosClient.post(
    '/ai-assistant/conversations',
    {},
    { timeout: CHAT_TIMEOUT_MS }
  )) as unknown as { id: number }

  return created.id
}

/**
 * Tạo mới một hội thoại AI
 */
export async function createNewAiConversation(): Promise<number> {
  const created = (await axiosClient.post(
    '/ai-assistant/conversations',
    {},
    { timeout: CHAT_TIMEOUT_MS }
  )) as unknown as { id: number }

  return created.id
}

/**
 * Xóa lịch sử hội thoại hiện tại trên Backend
 */
export async function clearAiConversation(conversationId: number): Promise<void> {
  await axiosClient.delete(`/ai-assistant/conversations/${conversationId}`, {
    timeout: CHAT_TIMEOUT_MS,
  })
}

/**
 * Tải lịch sử tin nhắn của một hội thoại
 */
export async function getAiConversationMessages(
  conversationId: number
): Promise<AiChatMessage[]> {
  const raw = (await axiosClient.get(
    `/ai-assistant/conversations/${conversationId}/messages`,
    { timeout: CHAT_TIMEOUT_MS }
  )) as unknown as RawMessage[]

  if (!Array.isArray(raw)) return []

  const filtered = raw.filter(
    (m) => m.role === 'USER' || m.role === 'ASSISTANT'
  )

  return filtered.map((m, idx) => {
    const prevUserText =
      m.role === 'ASSISTANT' && idx > 0 && filtered[idx - 1].role === 'USER'
        ? filtered[idx - 1].content
        : ''
    return {
      id: String(m.id),
      role: m.role === 'USER' ? 'USER' : 'ASSISTANT',
      content: m.content || '',
      createdAt: m.createdAt || new Date().toISOString(),
      shortcuts:
        m.role === 'ASSISTANT'
          ? detectAdminShortcuts(prevUserText, m.content)
          : undefined,
    }
  })
}

/**
 * Tra cứu RAG trực tiếp qua endpoint `/admin/knowledge/search` khi API hội thoại chưa mở quyền ADMIN hoặc Ollama tạm ngưng
 */
async function buildRagFallbackReply(question: string): Promise<string> {
  try {
    const result = await searchKnowledge(question)
    if (result.articles && result.articles.length > 0) {
      const topArticles = result.articles.slice(0, 2)
      const snippets = topArticles
        .map(
          (art, idx) =>
            `${idx + 1}. **${art.title}** (Bản ${art.version}):\n${art.content.slice(0, 420)}${art.content.length > 420 ? '…' : ''}`
        )
        .join('\n\n')
      return `Dưới đây là thông tin tra cứu từ **Kho tri thức AI (${result.mode === 'HYBRID' ? 'Ngữ nghĩa + Từ khóa' : 'Từ khóa'})**:\n\n${snippets}`
    }
  } catch {
    // Ignore fallback error and return helpful guidance below
  }

  return (
    'Hiện chưa kết nối trực tiếp được phiên hội thoại Ollama cho tài khoản Admin (hoặc dịch vụ Ollama local chưa bật).\n\n' +
    'Bạn có thể kiểm tra kết nối Ollama (`OLLAMA_BASE_URL`) hoặc sử dụng các lối tắt bên dưới để chuyển nhanh tới phân hệ cần xử lý.'
  )
}

/**
 * Gửi tin nhắn tới ai-assistant-service (Ollama + RAG)
 */
export async function sendAdminAiMessage(
  conversationId: number | null,
  content: string
): Promise<{
  conversationId: number | null
  reply: AiChatMessage
}> {
  const trimmed = content.trim()
  let activeId = conversationId

  try {
    if (!activeId) {
      activeId = await getOrCreateAiConversation()
    }

    const res = (await axiosClient.post(
      `/ai-assistant/conversations/${activeId}/messages`,
      {
        content: trimmed,
        clientKey: makeClientKey(),
      },
      { timeout: CHAT_TIMEOUT_MS }
    )) as unknown as SendMessageResponse

    const messages = Array.isArray(res?.messages) ? res.messages : []
    const assistantMsg =
      [...messages].reverse().find((m) => m.role === 'ASSISTANT') ||
      messages[messages.length - 1]

    const replyText =
      assistantMsg?.content ||
      'Mình đã ghi nhận yêu cầu. Bạn cần hỗ trợ thêm thông tin nào trên cổng Quản trị?'

    return {
      conversationId: activeId,
      reply: {
        id: String(assistantMsg?.id ?? res?.id ?? `ai-${Date.now()}`),
        role: 'ASSISTANT',
        content: replyText,
        createdAt: assistantMsg?.createdAt || new Date().toISOString(),
        shortcuts: detectAdminShortcuts(trimmed, replyText),
      },
    }
  } catch (cause) {
    // Nếu Backend đang chặn role ADMIN (403) hoặc Ollama local chưa phản hồi (503), tự động fallback sang RAG Knowledge Search của Admin
    const ragReply = await buildRagFallbackReply(trimmed)
    const errDetail =
      cause instanceof Error && cause.message ? `\n\n*(Lưu ý hệ thống: ${cause.message})*` : ''

    return {
      conversationId: activeId,
      reply: {
        id: `fallback-${Date.now()}`,
        role: 'ASSISTANT',
        content: `${ragReply}${errDetail}`,
        createdAt: new Date().toISOString(),
        shortcuts: detectAdminShortcuts(trimmed, ragReply),
        isFallback: true,
      },
    }
  }
}
