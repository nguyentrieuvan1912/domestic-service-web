import { API_BASE_URL } from './catalog'
import { readSession, saveSession } from './identity'

export async function customerRequest<T>(service: string, path: string, options: RequestInit = {}): Promise<T> {
  const session = readSession('CUSTOMER')
  if (!session) throw new Error('Vui lòng đăng nhập tài khoản khách hàng.')
  const response = await fetch(`${API_BASE_URL}/api/v1/${service}${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${session.accessToken}`, 'Content-Type': 'application/json' },
  })
  if (readSession('CUSTOMER')?.accessToken !== session.accessToken) throw new Error('Phiên đăng nhập đã thay đổi.')
  if (!response.ok) {
    if (response.status === 401) saveSession('CUSTOMER', null)
    const problem = await response.json().catch(() => null)
    throw new Error(problem?.detail || 'Hệ thống chưa xử lý được yêu cầu. Vui lòng thử lại.')
  }
  return response.status === 204 ? undefined as T : response.json()
}

export function postCustomer<T>(service: string, path: string, body?: unknown) {
  return customerRequest<T>(service, path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })
}
