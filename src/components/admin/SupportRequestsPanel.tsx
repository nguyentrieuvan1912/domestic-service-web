import { useState } from 'react'
import { adminRequest } from '../../api/operations'
import { useAdminResource } from '../../hooks/useAdminResource'
import { useAdminToast } from './AdminToast'
import AdminWorkBadge from './AdminWorkBadge'

type Request = {
  id: number
  name: string
  email: string
  subject: string
  message: string
  status: string
  adminNote: string
}

const statusLabels: Record<string, string> = {
  OPEN: 'Mới gửi',
  PENDING: 'Chờ xử lý',
  IN_PROGRESS: 'Đang xử lý',
  RESOLVED: 'Đã giải quyết',
}

const statusStyles: Record<string, string> = {
  OPEN: 'border-amber-200 bg-amber-50 text-amber-800',
  PENDING: 'border-amber-200 bg-amber-50 text-amber-800',
  IN_PROGRESS: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  RESOLVED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
}

const load = () => adminRequest<Request[]>('identity', '/admin/support-requests')

export default function SupportRequestsPanel() {
  const toast = useAdminToast()
  const resource = useAdminResource(load, [])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<number | null>(null)

  const update = async (item: Request, status: string) => {
    const note = window.prompt('Ghi chú xử lý', item.adminNote || '')
    if (note === null) return
    setBusy(item.id)
    setError('')
    try {
      await adminRequest('identity', '/admin/support-requests/' + item.id, 'PATCH', {
        status,
        adminNote: note,
      })
      toast.success(`Đã cập nhật yêu cầu hỗ trợ #${item.id}.`)
      resource.retry()
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : 'Chưa lưu được yêu cầu.'
      setError(msg)
      toast.error(msg)
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Yêu cầu hỗ trợ từ khách hàng
            <AdminWorkBadge target="/admin/reviews#support-requests" />
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Tiếp nhận và phản hồi các phiếu yêu cầu hỗ trợ gửi từ cổng khách hàng
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
          {resource.data.length} yêu cầu
        </span>
      </div>

      {resource.loading && (
        <p role="status" className="py-6 text-center text-sm text-slate-400">
          Đang tải yêu cầu hỗ trợ...
        </p>
      )}

      {(error || resource.error) && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{error || resource.error}</span>
          <button
            type="button"
            onClick={resource.retry}
            className="rounded-lg border border-red-200 bg-white px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            Thử lại
          </button>
        </div>
      )}

      {!resource.loading && !resource.data.length && (
        <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
          Chưa có yêu cầu hỗ trợ nào cần xử lý.
        </div>
      )}

      <div className="divide-y divide-slate-100">
        {resource.data.map((item) => (
          <article
            key={item.id}
            className="flex flex-col justify-between gap-4 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-start"
          >
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-slate-500">
                  #{item.id}
                </span>
                <p className="font-semibold text-slate-900">{item.subject}</p>
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    statusStyles[item.status] ||
                    'border-slate-200 bg-slate-100 text-slate-700'
                  }`}
                >
                  {statusLabels[item.status] || item.status}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-slate-700">{item.message}</p>
              <p className="text-xs text-slate-500">
                <span className="font-medium text-slate-700">{item.name}</span> •{' '}
                {item.email}
                {item.adminNote ? ` • Ghi chú: ${item.adminNote}` : ''}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void update(item, 'IN_PROGRESS')}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Tiếp nhận xử lý
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void update(item, 'RESOLVED')}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
              >
                Đã xử lý
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

