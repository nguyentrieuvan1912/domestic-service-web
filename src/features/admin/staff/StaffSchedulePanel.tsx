import { useMemo, useState } from 'react'
import type { Staff, StaffScheduleBooking, StaffScheduleInterval } from '../../../data/mockAdminStaff'
import { staffLevelLabels } from '../../../data/mockAdminStaff'

function StaffInitialsAvatar({ name, src }: { name: string; src?: string }) {
  const initials = (name || '?')
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className="h-9 w-9 shrink-0 rounded-full border border-slate-200 object-cover"
      />
    )
  }

  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">
      {initials || '?'}
    </div>
  )
}

interface StaffSchedulePanelProps {
  staff: Staff[]
  onOpenProfile: (member: Staff) => void
  formatAreaLabel: (areaId: string) => string
}

type ScheduleRange = 'TODAY' | 'THIS_WEEK' | 'NEXT_WEEK'
type RegistrationFilter = 'ALL' | 'REGISTERED' | 'UNREGISTERED'

const TZ = 'Asia/Ho_Chi_Minh'
const DAY_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

function todayIsoInVn(): string {
  return new Date().toLocaleDateString('sv-SE', { timeZone: TZ })
}

function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return dt.toISOString().slice(0, 10)
}

function mondayOfWeek(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  const dow = dt.getUTCDay() // 0 = Sun, 1 = Mon ... 6 = Sat
  const diff = dow === 0 ? -6 : 1 - dow
  return addDays(isoDate, diff)
}

function formatDayHeader(isoDate: string): { short: string; dm: string; full: string } {
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  const dow = dt.getUTCDay()
  const dd = String(d).padStart(2, '0')
  const mm = String(m).padStart(2, '0')
  const fullDays = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']
  return {
    short: DAY_SHORT[dow],
    dm: `${dd}/${mm}`,
    full: `${fullDays[dow]}, ${dd}/${mm}/${y}`,
  }
}

function formatTimeHm(iso: string): string {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: TZ,
    })
  } catch {
    return iso.slice(11, 16)
  }
}

function bookingDateIso(iso: string): string {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleDateString('sv-SE', { timeZone: TZ })
  } catch {
    return iso.slice(0, 10)
  }
}

function intervalsForDate(member: Staff, isoDate: string): StaffScheduleInterval[] {
  const found = member.schedule?.days?.find((day) => day.date === isoDate)
  return found?.intervals ?? []
}

function bookingsForDate(member: Staff, isoDate: string): StaffScheduleBooking[] {
  return (member.schedule?.bookings ?? []).filter((b) => bookingDateIso(b.startsAt) === isoDate)
}

export default function StaffSchedulePanel({
  staff,
  onOpenProfile,
  formatAreaLabel,
}: StaffSchedulePanelProps) {
  const todayIso = useMemo(() => todayIsoInVn(), [])
  const thisWeekStart = useMemo(() => mondayOfWeek(todayIso), [todayIso])
  const nextWeekStart = useMemo(() => addDays(thisWeekStart, 7), [thisWeekStart])

  const [range, setRange] = useState<ScheduleRange>('TODAY')
  const [regFilter, setRegFilter] = useState<RegistrationFilter>('ALL')

  const activeStaff = useMemo(
    () => staff.filter((member) => member.status === 'ACTIVE'),
    [staff]
  )

  const weekDates = useMemo(() => {
    const start = range === 'NEXT_WEEK' ? nextWeekStart : thisWeekStart
    return Array.from({ length: 7 }, (_, i) => addDays(start, i))
  }, [range, thisWeekStart, nextWeekStart])

  const todayStats = useMemo(() => {
    let registered = 0
    let withBookings = 0
    for (const member of activeStaff) {
      if (intervalsForDate(member, todayIso).length > 0) registered += 1
      if (bookingsForDate(member, todayIso).length > 0) withBookings += 1
    }
    return {
      total: activeStaff.length,
      registered,
      unregistered: activeStaff.length - registered,
      withBookings,
    }
  }, [activeStaff, todayIso])

  const filteredStaff = useMemo(() => {
    if (regFilter === 'ALL') return activeStaff
    return activeStaff.filter((member) => {
      const hasSchedule =
        range === 'TODAY'
          ? intervalsForDate(member, todayIso).length > 0
          : weekDates.some((d) => intervalsForDate(member, d).length > 0)
      return regFilter === 'REGISTERED' ? hasSchedule : !hasSchedule
    })
  }, [activeStaff, regFilter, range, todayIso, weekDates])

  const dayCounts = useMemo(() => {
    return weekDates.map((d) =>
      filteredStaff.reduce(
        (count, member) => count + (intervalsForDate(member, d).length > 0 ? 1 : 0),
        0
      )
    )
  }, [weekDates, filteredStaff])

  const todayHeader = formatDayHeader(todayIso)
  const rangeLabel =
    range === 'TODAY'
      ? `Hôm nay (${todayHeader.full})`
      : `${formatDayHeader(weekDates[0]).dm} – ${formatDayHeader(weekDates[6]).dm}`

  return (
    <div className="space-y-4 p-4 sm:p-6">
      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <p className="text-xs font-medium text-slate-500">NV đang hoạt động</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{todayStats.total}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
          <p className="text-xs font-medium text-emerald-700">Đã đăng ký hôm nay</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{todayStats.registered}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
          <p className="text-xs font-medium text-amber-700">Đang có ca hôm nay</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">{todayStats.withBookings}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-xs font-medium text-slate-500">Chưa đăng ký hôm nay</p>
          <p className="mt-1 text-2xl font-bold text-slate-700">{todayStats.unregistered}</p>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'TODAY', label: 'Hôm nay' },
              { id: 'THIS_WEEK', label: 'Tuần này' },
              { id: 'NEXT_WEEK', label: 'Tuần tới' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setRange(item.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                range === item.id
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
          <span className="ml-1 text-xs font-medium text-slate-500">{rangeLabel}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'ALL', label: 'Tất cả' },
              { id: 'REGISTERED', label: 'Đã đăng ký lịch' },
              { id: 'UNREGISTERED', label: 'Chưa đăng ký' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setRegFilter(item.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                regFilter === item.id
                  ? 'bg-slate-800 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {filteredStaff.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 px-6 py-12 text-center text-sm text-slate-500">
          Không có nhân viên nào phù hợp với bộ lọc lịch làm việc hiện tại.
        </div>
      ) : range === 'TODAY' ? (
        /* TODAY VIEW */
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Nhân viên</th>
                <th className="px-4 py-3">Khu vực</th>
                <th className="px-4 py-3">Khung giờ đăng ký hôm nay</th>
                <th className="px-4 py-3">Ca đã nhận hôm nay</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredStaff.map((member) => {
                const intervals = intervalsForDate(member, todayIso)
                const bookings = bookingsForDate(member, todayIso)
                const isRegistered = intervals.length > 0
                return (
                  <tr key={member.id} className="transition hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <StaffInitialsAvatar name={member.fullName} src={member.avatar} />
                        <div>
                          <p className="font-semibold text-slate-900">{member.fullName}</p>
                          <p className="text-xs text-slate-500">
                            {member.phone || member.email || `#${member.id}`} ·{' '}
                            {staffLevelLabels[member.rank]}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {member.areaIds.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {member.areaIds.slice(0, 3).map((area) => (
                            <span
                              key={area}
                              className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                            >
                              {formatAreaLabel(area)}
                            </span>
                          ))}
                          {member.areaIds.length > 3 && (
                            <span className="text-xs text-slate-400">
                              +{member.areaIds.length - 3}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Chưa gán khu vực</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {isRegistered ? (
                        <div className="flex flex-wrap gap-1.5">
                          {intervals.map((slot, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700"
                            >
                              {formatTimeHm(slot.startsAt)} – {formatTimeHm(slot.endsAt)}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500">
                          Chưa đăng ký
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {bookings.length > 0 ? (
                        <div className="flex flex-col gap-1">
                          {bookings.map((b) => (
                            <span
                              key={b.id}
                              className="inline-flex w-fit items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800"
                            >
                              <span>{b.bookingCode}</span>
                              <span className="text-amber-600">
                                ({formatTimeHm(b.startsAt)}–{formatTimeHm(b.endsAt)})
                              </span>
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Trống ca</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenProfile(member)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                      >
                        Hồ sơ
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* WEEKLY MATRIX VIEW (THIS WEEK / NEXT WEEK) */
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 font-semibold text-slate-600">
              <tr>
                <th className="sticky left-0 z-10 min-w-[200px] bg-slate-50 px-4 py-3 text-xs uppercase tracking-wider text-slate-500">
                  Nhân viên ({filteredStaff.length})
                </th>
                {weekDates.map((iso, idx) => {
                  const hdr = formatDayHeader(iso)
                  const isToday = iso === todayIso
                  return (
                    <th
                      key={iso}
                      className={`min-w-[112px] px-2.5 py-2.5 text-center ${
                        isToday ? 'bg-emerald-50 text-emerald-800' : ''
                      }`}
                    >
                      <div className="font-bold">
                        {hdr.short} · {hdr.dm}
                      </div>
                      <div className="mt-0.5 text-[11px] font-medium text-slate-500">
                        {isToday ? 'Hôm nay · ' : ''}
                        <span className="font-semibold text-emerald-700">{dayCounts[idx]} NV</span>
                      </div>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredStaff.map((member) => (
                <tr key={member.id} className="transition hover:bg-slate-50/70">
                  <td className="sticky left-0 z-10 bg-white px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(member)}
                      className="flex items-center gap-2.5 text-left hover:text-emerald-700"
                    >
                      <StaffInitialsAvatar name={member.fullName} src={member.avatar} />
                      <div>
                        <p className="font-semibold text-slate-900">{member.fullName}</p>
                        <p className="text-[11px] text-slate-500">
                          {staffLevelLabels[member.rank]}
                        </p>
                      </div>
                    </button>
                  </td>
                  {weekDates.map((iso) => {
                    const intervals = intervalsForDate(member, iso)
                    const bookings = bookingsForDate(member, iso)
                    const isToday = iso === todayIso
                    return (
                      <td
                        key={iso}
                        className={`px-2 py-2 text-center align-middle ${
                          isToday ? 'bg-emerald-50/40' : ''
                        }`}
                      >
                        {intervals.length > 0 ? (
                          <div className="flex flex-col items-center gap-1">
                            {intervals.map((slot, i) => (
                              <span
                                key={i}
                                className="inline-block whitespace-nowrap rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700"
                              >
                                {formatTimeHm(slot.startsAt)}–{formatTimeHm(slot.endsAt)}
                              </span>
                            ))}
                            {bookings.length > 0 && (
                              <span
                                title={bookings.map((b) => b.bookingCode).join(', ')}
                                className="inline-block rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800"
                              >
                                {bookings.length} ca
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
