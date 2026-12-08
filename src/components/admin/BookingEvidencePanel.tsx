import { useEffect, useState } from 'react'
import { adminRequest } from '../../api/operations'

type Evidence = {
  id: number
  staffId: number
  assignmentId: number
  stage: 'BEFORE' | 'AFTER'
  mimeType: string
  thumbnailUrl: string
  createdAt: string
  messageId: number
  sha256: string
  width: number
  height: number
}
type Original = { type?: 'image' | 'video'; url?: string; dataUrl?: string }

const stages = ['BEFORE', 'AFTER'] as const
const stageName = { BEFORE: 'Trước khi thực hiện', AFTER: 'Sau khi thực hiện' }
const mediaName = (item: Evidence) => item.mimeType?.startsWith('video/') ? 'Video' : 'Ảnh'

export default function BookingEvidencePanel({ bookingId }: { bookingId: string }) {
  const [items, setItems] = useState<Evidence[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [original, setOriginal] = useState<Original | null>(null)
  const [mediaError, setMediaError] = useState('')
  const [mediaLoading, setMediaLoading] = useState(false)
  const selected = items.find(item => item.id === selectedId)

  useEffect(() => {
    let active = true
    let running = false
    setItems([])
    setSelectedId(null)
    setLoading(true)
    setError('')
    const load = async () => {
      if (running || document.hidden) return
      running = true
      try {
        const result = await adminRequest<Evidence[]>('booking', `/bookings/${bookingId}/evidence`)
        if (!active) return
        setItems(result)
        setSelectedId(current => result.some(item => item.id === current) ? current : null)
        setError('')
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Chưa tải được minh chứng.')
      } finally {
        running = false
        if (active) setLoading(false)
      }
    }
    void load()
    const timer = window.setInterval(() => void load(), 15000)
    const onVisibility = () => { if (!document.hidden) void load() }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      active = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [bookingId])

  useEffect(() => {
    if (selectedId === null) return
    let active = true
    setOriginal(null)
    setMediaError('')
    setMediaLoading(true)
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedId(null)
    }
    window.addEventListener('keydown', closeOnEscape)
    void adminRequest<Original>('booking', `/bookings/${bookingId}/evidence/${selectedId}/original`)
      .then(result => { if (active) setOriginal(result) })
      .catch(cause => { if (active) setMediaError(cause instanceof Error ? cause.message : 'Chưa mở được tệp gốc.') })
      .finally(() => { if (active) setMediaLoading(false) })
    return () => {
      active = false
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [bookingId, selectedId])

  return (
    <section className="space-y-4 rounded-2xl border border-emerald-100 bg-emerald-50/40 p-5">
      <h3 className="text-sm font-bold uppercase text-slate-900">Minh chứng trước và sau</h3>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {loading && <p className="text-sm text-slate-500">Đang tải minh chứng…</p>}
      {!loading && !error && items.length === 0 && <p className="rounded-xl border border-dashed border-slate-200 bg-white p-5 text-center text-sm text-slate-500">Đơn chưa có ảnh hoặc video minh chứng.</p>}
      {stages.map(stage => {
        const files = items.filter(item => item.stage === stage)
        return (
          <div key={stage} className="space-y-3">
            <h4 className="text-xs font-bold uppercase text-emerald-800">{stageName[stage]} · {files.length} tệp</h4>
            <div className="grid gap-3 sm:grid-cols-2">
              {files.map(item => (
                <article key={item.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <button onClick={() => { setOriginal(null); setMediaError(''); setSelectedId(item.id) }}
                    className="block w-full text-left" aria-label={`Xem ${mediaName(item).toLowerCase()} minh chứng #${item.id}`}>
                    <img src={item.thumbnailUrl} alt={`${stageName[stage]} của nhân viên #${item.staffId}`} className="h-40 w-full object-cover" />
                    <div className="space-y-1 p-3">
                      <p className="text-xs font-bold text-slate-800">{mediaName(item)} #{item.id} · Nhân viên #{item.staffId}</p>
                      <p className="text-xs text-slate-500">{new Date(item.createdAt).toLocaleString('vi-VN')}</p>
                    </div>
                  </button>
                  <details className="border-t border-slate-100 px-3 py-2 text-xs text-slate-500">
                    <summary className="cursor-pointer font-semibold">Dấu vết minh chứng</summary>
                    <p className="mt-2">Ca #{item.assignmentId} · Tin nhắn #{item.messageId}</p>
                    <p>{item.width} × {item.height} px</p>
                    <p className="mt-1 break-all">SHA-256: {item.sha256}</p>
                  </details>
                </article>
              ))}
            </div>
          </div>
        )
      })}
      {selected && (
        <div role="dialog" aria-modal="true" aria-label="Xem minh chứng" className="fixed inset-0 z-[80] flex flex-col items-center justify-center gap-4 bg-slate-950/95 p-6">
          <div className="flex w-full max-w-5xl flex-wrap items-center justify-between gap-4 text-white">
            <p className="text-sm font-semibold">{mediaName(selected)} #{selected.id} · Nhân viên #{selected.staffId} · {stageName[selected.stage]}</p>
            <button autoFocus onClick={() => setSelectedId(null)} className="rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-900">Đóng</button>
          </div>
          {mediaLoading && <p className="text-sm text-white">Đang tải tệp gốc…</p>}
          {mediaError && <p role="alert" className="text-sm text-red-300">{mediaError}</p>}
          {original?.type === 'video' && original.url
            ? <video src={original.url} poster={selected.thumbnailUrl} controls playsInline className="max-h-[75vh] max-w-full" />
            : <img src={original?.url || original?.dataUrl || selected.thumbnailUrl} alt="Minh chứng" className="max-h-[75vh] max-w-full object-contain" />}
        </div>
      )}
    </section>
  )
}
