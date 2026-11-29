import { useEffect, useId, useState, type FormEvent } from 'react'

export interface ConfirmDialogProps {
  open?: boolean
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'danger' | 'primary'
  requireReason?: boolean
  reasonLabel?: string
  reasonPlaceholder?: string
  initialReason?: string
  loading?: boolean
  isLoading?: boolean
  onConfirm: (reason: string) => void | Promise<void>
  onCancel: () => void
}

export default function ConfirmDialog({
  open = true,
  title,
  description,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy bỏ',
  variant = 'danger',
  requireReason = false,
  reasonLabel = 'Lý do thực hiện',
  reasonPlaceholder = 'Nhập lý do cụ thể...',
  initialReason = '',
  loading = false,
  isLoading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const [reason, setReason] = useState(initialReason)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const titleId = useId()
  const descId = useId()
  const busy = loading || isLoading || submitting

  useEffect(() => {
    if (open) {
      setReason(initialReason)
      setError('')
    }
  }, [open, initialReason])

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        onCancel()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open, busy, onCancel])

  if (!open) return null

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    const trimmed = reason.trim()
    if (requireReason && !trimmed) {
      setError('Vui lòng nhập lý do trước khi xác nhận.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      await onConfirm(trimmed)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể thực hiện thao tác. Vui lòng thử lại.')
    } finally {
      setSubmitting(false)
    }
  }

  const isDanger = variant === 'danger'

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[2px]"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <form onSubmit={handleSubmit} className="p-6">
          <div className="flex items-start gap-3.5">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                isDanger
                  ? 'border-rose-200/80 bg-rose-50 text-rose-600'
                  : 'border-emerald-200/80 bg-emerald-50 text-emerald-600'
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {isDanger ? (
                  <path d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                ) : (
                  <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                )}
              </svg>
            </span>

            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="text-base font-bold text-slate-900">
                {title}
              </h2>
              {description && (
                <p id={descId} className="mt-1 text-xs leading-5 text-slate-500">
                  {description}
                </p>
              )}
            </div>
          </div>

          {requireReason && (
            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                {reasonLabel} <span className="text-rose-500">*</span>
              </label>
              <textarea
                required
                rows={3}
                disabled={busy}
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value)
                  if (error) setError('')
                }}
                placeholder={reasonPlaceholder}
                className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100 disabled:opacity-60"
              />
            </div>
          )}

          {error && (
            <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600">
              {error}
            </p>
          )}

          <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
            >
              {cancelLabel}
            </button>
            <button
              type="submit"
              disabled={busy}
              className={`rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xs transition disabled:opacity-50 ${
                isDanger
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {busy ? 'Đang xử lý…' : confirmLabel}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
