import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { adminRequest } from '../../api/operations'
import { useAdminResource } from '../../hooks/useAdminResource'

type IncidentContext = { incidentId: number; bookingLabel: string }

export type IncidentAction = IncidentContext & (
  | { kind: 'message' }
  | { kind: 'penalty'; staff: { id: string; name: string }[] }
)

const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50'
const maxPenalty = 1_000_000_000
type Conversation = {
  status: string
  customerReplyClosed: boolean
  messages: { id: number; senderRole: string; content: string; createdAt: string }[]
}

export default function IncidentActionDialog({ action, onClose, onSaved }: {
  action: IncidentAction
  onClose: () => void
  onSaved: (notice: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const sending = useRef(false)
  const messageRequest = useRef({ content: '', key: '' })
  const [staffId, setStaffId] = useState(
    action.kind === 'penalty' && action.staff.length === 1 ? action.staff[0].id : '',
  )
  const [amount, setAmount] = useState('')
  const [content, setContent] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const isPenalty = action.kind === 'penalty'
  const path = `/admin/incidents/${action.incidentId}/customer-messages`
  const load = useCallback(() => isPenalty ? Promise.resolve(null) : adminRequest<Conversation>('booking', path), [isPenalty, path])
  const conversation = useAdminResource(load, null)
  const title = isPenalty ? 'Phạt nhân viên' : 'Nhắn tin cho khách hàng'
  const reasonPrefix = `Sự cố #${action.incidentId} · Đơn ${action.bookingLabel} — `

  useEffect(() => {
    const modal = dialog.current
    modal?.showModal()
    return () => modal?.close()
  }, [])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const text = content.trim()
    if (sending.current || !text) return
    sending.current = true
    setBusy(true)
    setError('')
    try {
      if (action.kind === 'message') {
        if (messageRequest.current.content !== text) {
          messageRequest.current = { content: text, key: crypto.randomUUID() }
        }
        await adminRequest('booking', path, 'POST', {
          content: text,
          clientKey: messageRequest.current.key,
        })
        setContent('')
        messageRequest.current = { content: '', key: '' }
        conversation.retry()
      } else {
        const value = Number(amount)
        if (!action.staff.some(person => person.id === staffId) ||
            !Number.isSafeInteger(value) || value < 1 || value > maxPenalty) {
          setError('Chọn nhân viên và nhập số tiền phạt hợp lệ.')
          return
        }
        const saved = await adminRequest<{ id: number; status: string }>('finance', '/admin/discipline', 'POST', {
          staffId: Number(staffId),
          kind: 'PENALTY',
          amount: value,
          violationCode: 'BOOKING_INCIDENT',
          reason: reasonPrefix + text,
          requestKey: `booking-incident-penalty:${action.incidentId}:${staffId}`,
        })
        onSaved(saved.status === 'APPLIED'
          ? `Đã trừ tiền phạt. Mã lệnh #${saved.id}.`
          : `Đã tạo lệnh #${saved.id}. Đang chờ ví nhân viên đủ tiền.`)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Chưa xử lý được yêu cầu.')
    } finally {
      sending.current = false
      setBusy(false)
    }
  }

  const setRepliesClosed = async (closed: boolean) => {
    if (sending.current) return
    sending.current = true
    setBusy(true)
    setError('')
    try {
      await adminRequest('booking', path, 'PATCH', { customerReplyClosed: closed })
      conversation.setData(current => current ? { ...current, customerReplyClosed: closed } : current)
      conversation.retry()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Chưa đổi được quyền phản hồi.')
    } finally {
      sending.current = false
      setBusy(false)
    }
  }

  const thread = conversation.data
  return (
    <dialog
      ref={dialog}
      aria-labelledby="incident-action-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!sending.current) onClose()
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border-0 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/50 sm:p-6"
    >
      <form className="space-y-4" onSubmit={(event) => void submit(event)}>
        <header>
          <h2 id="incident-action-title" className="text-lg font-bold">{title}</h2>
          <p className="mt-1 text-sm text-slate-600">
            Đơn {action.bookingLabel} · Sự cố #{action.incidentId}
          </p>
        </header>
        {action.kind === 'penalty' ? (
          <>
            <label className="block space-y-1 text-sm font-medium">
              <span>Nhân viên</span>
              <select required className={input} value={staffId} disabled={busy || action.staff.length === 1}
                onChange={(event) => setStaffId(event.target.value)}>
                <option value="">Chọn nhân viên liên quan</option>
                {action.staff.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </label>
            <label className="block space-y-1 text-sm font-medium">
              <span>Số tiền phạt (đồng)</span>
              <input className={input} type="number" required min={1} max={maxPenalty} step={1}
                value={amount} disabled={busy} onChange={(event) => setAmount(event.target.value)} />
            </label>
            <p className="text-xs text-slate-600">Hệ thống ghi lệnh vào lịch sử thưởng phạt và trừ tiền khi ví đủ số dư.</p>
          </>
        ) : (
          <div className="space-y-3">
            {conversation.loading && <p role="status" className="text-sm text-slate-600">Đang tải hội thoại…</p>}
            {conversation.error && (
              <p role="alert" className="text-sm text-rose-700">{conversation.error}{' '}
                <button type="button" onClick={conversation.retry} className="underline">Tải lại</button>
              </p>
            )}
            {thread && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                  <span>{thread.customerReplyClosed ? 'Đã dừng nhận phản hồi từ khách' :
                    thread.status === 'RESOLVED' ? 'Khách vẫn có thể phản hồi' : 'Có thể dừng nhận phản hồi sau khi xử lý sự cố'}</span>
                  {(thread.customerReplyClosed || thread.status === 'RESOLVED') && (
                    <button type="button" disabled={busy}
                      onClick={() => void setRepliesClosed(!thread.customerReplyClosed)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold disabled:opacity-50">
                      {thread.customerReplyClosed ? 'Mở lại phản hồi' : 'Dừng nhận phản hồi'}
                    </button>
                  )}
                </div>
                <ol className="max-h-56 space-y-2 overflow-y-auto" aria-label="Lịch sử tin nhắn">
                  {thread.messages.map(message => (
                    <li key={message.id} className={`rounded-lg p-2.5 text-sm ${message.senderRole === 'ADMIN' ? 'bg-emerald-50' : 'bg-slate-100'}`}>
                      <p className="text-xs font-semibold text-slate-600">{message.senderRole === 'ADMIN' ? 'Quản trị viên' : 'Khách hàng'}
                        {' · '}{new Date(message.createdAt).toLocaleString('vi-VN')}</p>
                      <p className="whitespace-pre-wrap break-words">{message.content}</p>
                    </li>
                  ))}
                  {!thread.messages.length && <li className="text-sm text-slate-500">Chưa có tin nhắn.</li>}
                </ol>
              </>
            )}
          </div>
        )}
        <label className="block space-y-1 text-sm font-medium">
          <span>{isPenalty ? 'Lý do phạt' : 'Nội dung tin nhắn'}</span>
          <textarea className={input} required rows={4} maxLength={isPenalty ? 2000 - reasonPrefix.length : 2000}
            value={content} disabled={busy} onChange={(event) => setContent(event.target.value)} />
        </label>
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" disabled={busy} onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-50">
            Hủy
          </button>
          <button type="submit" disabled={busy || !content.trim() || (isPenalty ? !staffId || !amount : !thread)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${isPenalty ? 'bg-rose-700' : 'bg-emerald-700'}`}>
            {busy ? 'Đang xử lý…' : isPenalty ? 'Xác nhận phạt' : 'Gửi tin nhắn'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
