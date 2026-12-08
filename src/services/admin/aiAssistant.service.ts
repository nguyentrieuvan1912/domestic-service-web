import { http } from '../../api/axiosClient'

interface AiShortcut {
  label: string
  path: string
}

export interface AiChatMessage {
  id: string
  role: 'USER' | 'ASSISTANT'
  content: string
  createdAt: string
  shortcuts?: AiShortcut[]
}

interface StoredMessage {
  id: number
  role: AiChatMessage['role']
  content: string
  createdAt: string
  suggestions?: AiShortcut[]
}

const root = '/ai-assistant/admin/conversations'

function messageFromApi(message: StoredMessage): AiChatMessage {
  return {
    id: String(message.id),
    role: message.role,
    content: message.content,
    createdAt: message.createdAt,
    shortcuts: message.suggestions,
  }
}

export async function getOrCreateAiConversation(): Promise<number> {
  const conversations = await http.get<{ id: number }[]>(root)
  if (conversations.length) return conversations[0].id
  const created = await http.post<{ id: number }>(root, {})
  return created.id
}

export async function clearAiConversation(conversationId: number): Promise<void> {
  await http.delete(`${root}/${conversationId}`)
}

export async function getAiConversationMessages(conversationId: number): Promise<AiChatMessage[]> {
  const messages = await http.get<StoredMessage[]>(`${root}/${conversationId}/messages`)
  return messages.map(messageFromApi)
}

export async function sendAdminAiMessage(conversationId: number, content: string): Promise<AiChatMessage> {
  const result = await http.post<{ messages: StoredMessage[] }>(`${root}/${conversationId}/messages`, {
    content,
    clientKey: crypto.randomUUID?.() ?? `admin-ai-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  })
  const reply = result.messages.find(message => message.role === 'ASSISTANT')
  if (!reply) throw new Error('Hệ thống chưa trả về câu trả lời.')
  return messageFromApi(reply)
}
