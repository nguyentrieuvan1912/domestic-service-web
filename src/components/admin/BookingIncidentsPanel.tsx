import { useEffect, useMemo, useState } from 'react'
import { getStaff } from '../../api/identity'
import { adminRequest } from '../../api/operations'
import {
  bookingStatusLabels,
  bookingStatusStyles,
  type Booking,
} from '../../data/mockAdminBookings'
import { useAdminResource } from '../../hooks/useAdminResource'
import AdminWorkBadge from './AdminWorkBadge'
import IncidentActionDialog, { type IncidentAction } from './IncidentActionDialog'
import { useAdminToast } from './AdminToast'

type Attachment = { type: 'image' | 'video'; url: string }

type Incident = {
  id: number
  bookingId: number
  bookingCode: string
  reporterRole: string
  reason: string
  status: string
  staffId?: number
  createdAt: string
  staffName?: string
  attachments?: Attachment[]
}

type StaffEvidence = {
  id: number
  staffId: number
  assignmentId: number
  stage: 'BEFORE' | 'AFTER'
  mimeType: string
  thumbnailUrl: string
  createdAt: string
  width?: number
  height?: number
}

type EvidenceOriginal = { type?: 'image' | 'video'; url?: string; dataUrl?: string }

type LightboxItem =
  | {
      kind: 'reporter'
      title: string
      subtitle: string
      mediaType: 'image' | 'video'
      url: string
    }
  | {
      kind: 'staff'
      bookingId: number
      evidence: StaffEvidence
      title: string
      subtitle: string
    }

interface BookingIncidentsPanelProps {
  bookings?: Booking[]
  onInspectBooking?: (bookingId: string) => void
}

const loadIncidents = async () => {
  const [rows, staff] = await Promise.all([
    adminRequest<Incident[]>('booking', '/admin/incidents'),
    getStaff(),
  ])
  return rows.map((row) => ({
    ...row,
    staffName: staff.find((p) => p.id === String(row.staffId))?.fullName,
  }))
}

const formatCurrency = (amount?: number) =>
  typeof amount === 'number' && Number.isFinite(amount)
    ? `${amount.toLocaleString('vi-VN')}đ`
    : ''

const formatDateTime = (value?: string) => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('vi-VN')
}

const reporterRoleLabel = (role: string) => {
  if (role === 'CUSTOMER') return 'Khách hàng báo cáo'
  if (role === 'STAFF') return 'Nhân viên báo cáo'
  return role
}

const stageLabel: Record<'BEFORE' | 'AFTER', string> = {
  BEFORE: 'Trước ca làm',
  AFTER: 'Sau ca làm',
}

export default function BookingIncidentsPanel({
  bookings = [],
  onInspectBooking,
}: BookingIncidentsPanelProps) {
  const resource = useAdminResource(loadIncidents, [] as Incident[])
  const toast = useAdminToast()
  const [action, setAction] = useState<IncidentAction | null>(null)
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'RESOLVED'>('OPEN')
  const [busyId, setBusyId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [evidenceMap, setEvidenceMap] = useState<
    Record<number, { loading: boolean; items: StaffEvidence[]; error?: string }>
  >({})
  const [stageFilters, setStageFilters] = useState<Record<number, 'ALL' | 'BEFORE' | 'AFTER'>>({})
  const [lightbox, setLightbox] = useState<LightboxItem | null>(null)
  const [staffOriginal, setStaffOriginal] = useState<{
    loading: boolean
    data: EvidenceOriginal | null
    error: string
  }>({ loading: false, data: null, error: '' })

  const bookingById = useMemo(() => {
    const map = new Map<string, Booking>()
    for (const booking of bookings) {
      map.set(String(booking.id), booking)
      if (booking.bookingCode) map.set(booking.bookingCode, booking)
    }
    return map
  }, [bookings])

  const uniqueBookingIds = useMemo(
    () => Array.from(new Set(resource.data.map((item) => item.bookingId).filter(Boolean))),
    [resource.data],
  )
  const bookingIdsKey = uniqueBookingIds.join(',')

  useEffect(() => {
    if (!uniqueBookingIds.length) return
    let active = true

    setEvidenceMap((prev) => {
      const next = { ...prev }
      for (const id of uniqueBookingIds) {
        if (!next[id]) next[id] = { loading: true, items: [] }
      }
      return next
    })

    void Promise.all(
      uniqueBookingIds.map(async (bookingId) => {
        try {
          const items = await adminRequest<StaffEvidence[]>(
            'booking',
            `/bookings/${bookingId}/evidence`,
          )
          return { bookingId, items, error: '' }
        } catch (cause) {
          return {
            bookingId,
            items: [] as StaffEvidence[],
            error: cause instanceof Error ? cause.message : 'Chưa tải được ảnh nhân viên.',
          }
        }
      }),
    ).then((results) => {
      if (!active) return
      setEvidenceMap((prev) => {
        const next = { ...prev }
        for (const entry of results) {
          next[entry.bookingId] = {
            loading: false,
            items: entry.items,
            error: entry.error || undefined,
          }
        }
        return next
      })
    })

    return () => {
      active = false
    }
  }, [bookingIdsKey])

  useEffect(() => {
    if (!lightbox) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLightbox(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightbox])

  useEffect(() => {
    if (!lightbox || lightbox.kind !== 'staff') {
      setStaffOriginal({ loading: false, data: null, error: '' })
      return
    }
    let active = true
    setStaffOriginal({ loading: true, data: null, error: '' })
    void adminRequest<EvidenceOriginal>(
      'booking',
      `/bookings/${lightbox.bookingId}/evidence/${lightbox.evidence.id}/original`,
    )
      .then((data) => {
        if (active) setStaffOriginal({ loading: false, data, error: '' })
      })
      .catch((cause) => {
        if (active) {
          setStaffOriginal({
            loading: false,
            data: null,
            error: cause instanceof Error ? cause.message : 'Chưa mở được tệp gốc.',
          })
        }
      })
    return () => {
      active = false
    }
  }, [lightbox])

  const openCount = useMemo(
    () => resource.data.filter((item) => item.status === 'OPEN').length,
    [resource.data],
  )
  const resolvedCount = resource.data.length - openCount

  const visibleIncidents = useMemo(() => {
    return [...resource.data]
      .filter((item) => {
        if (statusFilter === 'OPEN') return item.status === 'OPEN'
        if (statusFilter === 'RESOLVED') return item.status !== 'OPEN'
        return true
      })
      .sort(
        (a, b) =>
          Number(b.status === 'OPEN') - Number(a.status === 'OPEN') ||
          Date.parse(b.createdAt) - Date.parse(a.createdAt),
      )
  }, [resource.data, statusFilter])

  const toggleStatus = async (item: Incident) => {
    setBusyId(item.id)
    setError('')
    try {
      await adminRequest('booking', '/admin/incidents/' + item.id, 'PATCH', {
        status: item.status === 'OPEN' ? 'RESOLVED' : 'OPEN',
      })
      resource.retry()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Chưa cập nhật được sự cố.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
      {/* Section header */}
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">
              Báo cáo sự cố trong ca làm
              <AdminWorkBadge target="/admin/bookings#booking-incidents" />
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Đối chiếu trực tiếp thông tin đơn hàng cùng ảnh báo cáo của khách và ảnh minh chứng trước/sau của nhân viên.
          </p>
        </div>

        {/* Status filter pills */}
        {resource.data.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: `Tất cả (${resource.data.length})` },
                { id: 'OPEN', label: `Chờ xử lý (${openCount})` },
                { id: 'RESOLVED', label: `Đã xử lý (${resolvedCount})` },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {resource.loading && <p className="text-sm text-slate-500">Đang tải danh sách báo cáo sự cố…</p>}

      {(error || resource.error) && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          <span>{error || resource.error}</span>
          <button
            type="button"
            onClick={resource.retry}
            className="rounded-lg bg-white px-3 py-1 text-xs font-bold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100"
          >
            Thử lại
          </button>
        </div>
      )}

      {!resource.loading && !resource.data.length && (
        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-500">
          Chưa có báo cáo sự cố nào.
        </p>
      )}

      {!resource.loading && resource.data.length > 0 && visibleIncidents.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-5 text-center text-sm text-slate-500">
          Không có báo cáo nào trong bộ lọc này.
        </p>
      )}

      {/* Incident cards */}
      <div className="space-y-4">
        {visibleIncidents.map((item) => {
          const booking =
            bookingById.get(String(item.bookingId)) || bookingById.get(item.bookingCode)
          const isOpen = item.status === 'OPEN'
          const staffName =
            item.staffName ||
            booking?.staffName ||
            (item.staffId ? `Nhân viên #${item.staffId}` : 'Chưa xác định nhân viên')
          const staffOptions = item.staffId
            ? [{ id: String(item.staffId), name: item.staffName || `Nhân viên #${item.staffId}` }]
            : booking?.assignedStaff ?? []
          const actionContext = {
            incidentId: item.id,
            bookingLabel: item.bookingCode || `#${item.bookingId}`,
          }
          const customerMedia = item.attachments ?? []
          const staffEvidenceState = evidenceMap[item.bookingId] ?? {
            loading: false,
            items: [],
          }
          const activeStage = stageFilters[item.id] ?? 'ALL'
          const filteredStaffEvidence = staffEvidenceState.items.filter(
            (ev) => activeStage === 'ALL' || ev.stage === activeStage,
          )
          const beforeCount = staffEvidenceState.items.filter((ev) => ev.stage === 'BEFORE').length
          const afterCount = staffEvidenceState.items.filter((ev) => ev.stage === 'AFTER').length

          return (
            <article
              key={item.id}
              className={`overflow-hidden rounded-2xl border bg-white transition ${
                isOpen ? 'border-rose-200/90 shadow-xs' : 'border-slate-200'
              }`}
            >
              {/* Card top header */}
              <div
                className={`flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 ${
                  isOpen ? 'border-rose-100 bg-rose-50/40' : 'border-slate-100 bg-slate-50/70'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-xs font-bold tracking-wide text-white">
                    {item.bookingCode || `Đơn #${item.bookingId}`}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                      item.reporterRole === 'CUSTOMER'
                        ? 'border-amber-200 bg-amber-50 text-amber-800'
                        : 'border-sky-200 bg-sky-50 text-sky-800'
                    }`}
                  >
                    {reporterRoleLabel(item.reporterRole)}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                      isOpen
                        ? 'border-rose-200 bg-rose-100 text-rose-800'
                        : 'border-emerald-200 bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {isOpen ? 'Chờ xử lý' : 'Đã xử lý'}
                  </span>
                  <span className="text-xs text-slate-500">
                    Báo lúc {formatDateTime(item.createdAt)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAction({ ...actionContext, kind: 'message' })}
                    className="rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-50"
                  >
                    Nhắn tin cho khách hàng
                  </button>
                  <button
                    type="button"
                    disabled={!staffOptions.length}
                    title={!staffOptions.length ? 'Chưa xác định nhân viên liên quan đến báo cáo' : undefined}
                    onClick={() => setAction({ ...actionContext, kind: 'penalty', staff: staffOptions })}
                    className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-40"
                  >
                    Phạt nhân viên
                  </button>
                  {onInspectBooking && booking && (
                    <button
                      type="button"
                      onClick={() => onInspectBooking(booking.id)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-400 hover:text-emerald-700"
                    >
                      Xem chi tiết đơn
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void toggleStatus(item)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                      isOpen
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {busyId === item.id
                      ? 'Đang lưu…'
                      : isOpen
                        ? 'Xác nhận đã xử lý'
                        : 'Mở lại báo cáo'}
                  </button>
                </div>
              </div>

              <div className="space-y-4 p-4">
                {/* Order context summary strip */}
                <div className="grid gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Đơn hàng & Dịch vụ
                    </p>
                    <p className="mt-0.5 truncate text-sm font-bold text-slate-900">
                      {booking?.serviceName || `Đơn #${item.bookingId}`}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-slate-500">ID #{item.bookingId}</span>
                      {booking && (
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${bookingStatusStyles[booking.status]}`}
                        >
                          {bookingStatusLabels[booking.status]}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Khách hàng
                    </p>
                    <p className="mt-0.5 truncate text-sm font-semibold text-slate-900">
                      {booking?.customerName || 'Chưa có thông tin khách'}
                    </p>
                    {booking?.customerPhone && (
                      <p className="mt-0.5 text-xs text-slate-500">{booking.customerPhone}</p>
                    )}
                  </div>

                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Nhân viên thực hiện
                    </p>
                    <p className="mt-0.5 truncate text-sm font-semibold text-slate-900">
                      {staffName}
                    </p>
                    {booking?.staffPhone && (
                      <p className="mt-0.5 text-xs text-slate-500">{booking.staffPhone}</p>
                    )}
                  </div>

                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Lịch làm & Tổng tiền
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">
                      {booking
                        ? [booking.bookingDate, booking.bookingTime].filter(Boolean).join(' · ')
                        : '—'}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {booking?.totalAmount ? (
                        <span className="font-semibold text-emerald-700">
                          {formatCurrency(booking.totalAmount)}
                        </span>
                      ) : null}
                      {booking?.totalAmount && booking?.address ? ' · ' : ''}
                      {booking?.address || ''}
                    </p>
                  </div>
                </div>

                {/* Incident reason */}
                <div
                  className={`rounded-xl border px-4 py-3 ${
                    isOpen
                      ? 'border-rose-200/70 bg-rose-50/40'
                      : 'border-slate-200 bg-slate-50/60'
                  }`}
                >
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Nội dung sự cố
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-900">
                    {item.reason}
                  </p>
                </div>

                {/* Side-by-side comparison: Customer vs Staff media */}
                <div className="grid gap-4 lg:grid-cols-2">
                  {/* Left: Customer / Reporter attachments */}
                  <div className="flex flex-col rounded-xl border border-amber-200/80 bg-amber-50/25 p-3.5">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wide text-amber-900">
                          {item.reporterRole === 'CUSTOMER'
                            ? 'Ảnh / Video từ khách hàng'
                            : 'Ảnh / Video đính kèm báo cáo'}
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Gửi kèm lúc báo cáo sự cố
                        </p>
                      </div>
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                        {customerMedia.length} tệp
                      </span>
                    </div>

                    {customerMedia.length === 0 ? (
                      <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-amber-200 bg-white/80 p-6 text-center text-xs text-slate-500">
                        Không có ảnh hoặc video đính kèm trong báo cáo này.
                      </div>
                    ) : (
                      <div
                        className={`grid gap-2.5 ${
                          customerMedia.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                        }`}
                      >
                        {customerMedia.map((attachment, index) => (
                          <div
                            key={`${attachment.url}-${index}`}
                            className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs"
                          >
                            {attachment.type === 'video' ? (
                              <video
                                src={attachment.url}
                                aria-label={`Video khiếu nại ${index + 1}`}
                                controls
                                playsInline
                                preload="none"
                                className="h-44 w-full bg-slate-950 object-contain"
                              />
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setLightbox({
                                    kind: 'reporter',
                                    title: `Ảnh báo cáo #${index + 1} · ${item.bookingCode || `Đơn #${item.bookingId}`}`,
                                    subtitle: `${reporterRoleLabel(item.reporterRole)} · ${formatDateTime(item.createdAt)}`,
                                    mediaType: 'image',
                                    url: attachment.url,
                                  })
                                }
                                className="group relative block w-full overflow-hidden bg-slate-100"
                              >
                                <img
                                  src={attachment.url}
                                  alt={`Ảnh khiếu nại ${index + 1}`}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  className="h-44 w-full object-cover transition duration-200 group-hover:scale-[1.02]"
                                />
                                <span className="absolute bottom-2 right-2 rounded-md bg-slate-900/75 px-2 py-0.5 text-[11px] font-semibold text-white">
                                  Phóng to
                                </span>
                              </button>
                            )}
                            <div className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs">
                              <span className="font-semibold text-slate-700">
                                {attachment.type === 'video' ? 'Video' : 'Ảnh'} #{index + 1}
                              </span>
                              <a
                                href={attachment.url}
                                target="_blank"
                                rel="noreferrer"
                                className="font-semibold text-emerald-700 hover:underline"
                              >
                                Mở tab mới
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Right: Staff before/after evidence */}
                  <div className="flex flex-col rounded-xl border border-emerald-200/80 bg-emerald-50/25 p-3.5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wide text-emerald-900">
                          Ảnh / Video minh chứng của nhân viên
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Minh chứng trước và sau khi thực hiện ca làm
                        </p>
                      </div>
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                        {staffEvidenceState.items.length} tệp
                      </span>
                    </div>

                    {staffEvidenceState.items.length > 0 && (beforeCount > 0 || afterCount > 0) && (
                      <div className="mb-3 flex flex-wrap gap-1.5">
                        {(
                          [
                            { id: 'ALL', label: `Tất cả (${staffEvidenceState.items.length})` },
                            { id: 'BEFORE', label: `Trước ca (${beforeCount})` },
                            { id: 'AFTER', label: `Sau ca (${afterCount})` },
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() =>
                              setStageFilters((prev) => ({ ...prev, [item.id]: tab.id }))
                            }
                            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                              activeStage === tab.id
                                ? 'bg-emerald-700 text-white'
                                : 'border border-emerald-200 bg-white text-emerald-900 hover:bg-emerald-50'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    )}

                    {staffEvidenceState.loading ? (
                      <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-emerald-200 bg-white/80 p-6 text-xs text-slate-500">
                        Đang tải ảnh minh chứng của nhân viên…
                      </div>
                    ) : staffEvidenceState.error ? (
                      <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-rose-200 bg-white/80 p-6 text-center text-xs text-rose-600">
                        {staffEvidenceState.error}
                      </div>
                    ) : filteredStaffEvidence.length === 0 ? (
                      <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-emerald-200 bg-white/80 p-6 text-center text-xs text-slate-500">
                        {staffEvidenceState.items.length === 0
                          ? 'Nhân viên chưa tải ảnh/video minh chứng cho đơn hàng này.'
                          : 'Không có tệp minh chứng ở giai đoạn đã chọn.'}
                      </div>
                    ) : (
                      <div
                        className={`grid gap-2.5 ${
                          filteredStaffEvidence.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                        }`}
                      >
                        {filteredStaffEvidence.map((ev) => {
                          const isVideo = ev.mimeType?.startsWith('video/')
                          return (
                            <div
                              key={ev.id}
                              className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setLightbox({
                                    kind: 'staff',
                                    bookingId: item.bookingId,
                                    evidence: ev,
                                    title: `${isVideo ? 'Video' : 'Ảnh'} minh chứng #${ev.id} · ${stageLabel[ev.stage]}`,
                                    subtitle: `${staffName} · ${formatDateTime(ev.createdAt)}`,
                                  })
                                }
                                className="group relative block w-full overflow-hidden bg-slate-100 text-left"
                              >
                                <img
                                  src={ev.thumbnailUrl}
                                  alt={`${stageLabel[ev.stage]} của ${staffName}`}
                                  loading="lazy"
                                  className="h-44 w-full object-cover transition duration-200 group-hover:scale-[1.02]"
                                />
                                <span
                                  className={`absolute left-2 top-2 rounded-md px-2 py-0.5 text-[11px] font-bold shadow-xs ${
                                    ev.stage === 'AFTER'
                                      ? 'bg-emerald-700 text-white'
                                      : 'bg-slate-900/80 text-white'
                                  }`}
                                >
                                  {stageLabel[ev.stage]}
                                </span>
                                <span className="absolute bottom-2 right-2 rounded-md bg-slate-900/75 px-2 py-0.5 text-[11px] font-semibold text-white">
                                  {isVideo ? 'Xem video' : 'Phóng to'}
                                </span>
                              </button>
                              <div className="flex items-center justify-between gap-2 px-2.5 py-2 text-[11px] text-slate-600">
                                <span className="font-semibold text-slate-800">
                                  {isVideo ? 'Video' : 'Ảnh'} #{ev.id}
                                </span>
                                <span>{formatDateTime(ev.createdAt)}</span>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </article>
          )
        })}
      </div>

      {/* Unified Lightbox for Customer & Staff Media */}
      {action && (
        <IncidentActionDialog
          action={action}
          onClose={() => setAction(null)}
          onSaved={(notice) => {
            setAction(null)
            toast.success(notice)
          }}
        />
      )}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Xem hình ảnh đối chiếu"
          className="fixed inset-0 z-[80] flex flex-col items-center justify-center gap-4 bg-slate-950/90 p-5"
          onClick={() => setLightbox(null)}
        >
          <div
            className="flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <p className="text-sm font-bold">{lightbox.title}</p>
              <p className="text-xs text-slate-300">{lightbox.subtitle}</p>
            </div>
            <button
              type="button"
              autoFocus
              onClick={() => setLightbox(null)}
              className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-900 hover:bg-slate-100"
            >
              Đóng (Esc)
            </button>
          </div>

          <div
            className="flex max-h-[80vh] w-full max-w-5xl flex-col items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            {lightbox.kind === 'reporter' ? (
              lightbox.mediaType === 'video' ? (
                <video
                  src={lightbox.url}
                  controls
                  playsInline
                  className="max-h-[76vh] max-w-full rounded-xl bg-black"
                />
              ) : (
                <img
                  src={lightbox.url}
                  alt={lightbox.title}
                  referrerPolicy="no-referrer"
                  className="max-h-[76vh] max-w-full rounded-xl object-contain"
                />
              )
            ) : (
              <>
                {staffOriginal.loading && (
                  <p className="mb-2 text-xs text-slate-300">Đang tải ảnh/video độ phân giải gốc…</p>
                )}
                {staffOriginal.error && (
                  <p className="mb-2 text-xs text-rose-300">{staffOriginal.error}</p>
                )}
                {staffOriginal.data?.type === 'video' && staffOriginal.data.url ? (
                  <video
                    src={staffOriginal.data.url}
                    poster={lightbox.evidence.thumbnailUrl}
                    controls
                    playsInline
                    className="max-h-[76vh] max-w-full rounded-xl bg-black"
                  />
                ) : (
                  <img
                    src={
                      staffOriginal.data?.url ||
                      staffOriginal.data?.dataUrl ||
                      lightbox.evidence.thumbnailUrl
                    }
                    alt={lightbox.title}
                    className="max-h-[76vh] max-w-full rounded-xl object-contain"
                  />
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
