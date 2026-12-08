import { Link as RouterLink, useNavigate } from 'react-router-dom'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { getOverview, emptyOverview, overviewKpis, overviewYear } from '../../api/overview'
import { exportCsv } from '../../api/operations'
import { CardSkeleton, TableSkeleton } from '../../components/admin/AdminSkeleton'
import {
  bookingStatusLabels,
  bookingStatusStyles,
  type BookingStatus,
} from '../../data/mockAdminBookings'
import { staffLevelLabels, type StaffLevel } from '../../data/mockAdminStaff'
import { useAdminResource } from '../../hooks/useAdminResource'

const loadDashboard = () => getOverview('month')

function getBookingStatusBadge(status: string): { label: string; className: string } {
  const key = status as BookingStatus
  return {
    label: bookingStatusLabels[key] || status,
    className:
      bookingStatusStyles[key] || 'bg-slate-100 text-slate-700 border-slate-200',
  }
}

function getStaffRankLabel(rank: string): string {
  return staffLevelLabels[rank as StaffLevel] || rank
}

export default function AdminDashboard() {
  const navigate = useNavigate()
  const resource = useAdminResource(loadDashboard, emptyOverview)
  const data = resource.data
  const month = new Date().getMonth() + 1
  const kpis = overviewKpis(data, [month])

  const recentBookings = data.bookings.slice(0, 5).map((b) => {
    const badge = getBookingStatusBadge(b.status)
    return {
      id: b.id,
      customerName: b.customerName,
      serviceName: b.serviceName,
      amount: b.totalAmount,
      status: b.status,
      statusLabel: badge.label,
      statusStyle: badge.className,
      time: b.createdAt,
    }
  })

  const topStaff = [...data.staff]
    .sort((a, b) => b.completedBookings - a.completedBookings)
    .slice(0, 5)
    .map((s) => ({
      id: s.id,
      name: s.fullName,
      phone: s.phone,
      specialty: getStaffRankLabel(s.rank),
      rating: s.averageRating,
      totalTrips: s.completedBookings,
      rank: s.rank,
    }))

  const trendData = data.monthly.map((m, idx) => {
    const monthNumber = idx + 1
    const bookingStat = data.booking.monthly.find((b) => b.month === monthNumber)
    return {
      month: m.month,
      revenue: m.revenue,
      platformFee: m.platformFee,
      bookings: Number(bookingStat?.bookings || 0),
      completed: Number(bookingStat?.completed || 0),
    }
  })

  const handleExportReport = () => {
    exportCsv('bao-cao-' + overviewYear + '.csv', [
      ['Tháng', 'Doanh thu đã xác nhận', 'Chuyển tiền Staff đã xác nhận', 'Phí đã quyết toán'],
      ...data.monthly.map((m) => [m.month, m.revenue, m.payout, m.platformFee]),
    ])
  }

  return (
    <div className="space-y-6">
      {resource.error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200/80 bg-red-50/90 px-4 py-3 text-sm text-red-800 shadow-2xs"
        >
          <span>{resource.error}</span>
          <button
            type="button"
            onClick={resource.retry}
            className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* 1. Header & Greeting Section */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
            Cổng thông tin Quản trị SaaS
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Chào mừng trở lại, Admin!
          </h1>
          <p className="mt-1.5 flex items-center gap-2 text-xs font-medium text-slate-500">
            <span>Báo cáo vận hành hệ thống CleanMaster</span>
            <span>•</span>
            <span className="font-semibold text-slate-700">
              {new Date().toLocaleDateString('vi-VN')}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportReport}
            className="inline-flex items-center justify-center whitespace-nowrap rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-emerald-700"
          >
            Tải báo cáo tháng (.CSV)
          </button>
        </div>
      </div>

      {/* 2. KPI Cards Grid (4 columns) */}
      {resource.loading ? (
        <div role="status" aria-label="Đang tải báo cáo...">
          <span className="sr-only">Đang tải báo cáo...</span>
          <CardSkeleton count={4} columns={4} />
        </div>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((kpi) => (
            <RouterLink
              key={kpi.id}
              to={`/admin/analytics?year=${overviewYear}&period=m${month}&report=${kpi.id === 'complete' ? 'completion' : kpi.id}`}
              className="group block rounded-xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-emerald-300 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-emerald-600"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {kpi.title}
                </p>
                <span className="text-xs font-semibold text-slate-300 transition group-hover:text-emerald-600">
                  ↗
                </span>
              </div>
              <p className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 lg:text-3xl">
                {kpi.value}
              </p>
              <div className="mt-3 flex items-center gap-2 text-xs">
                {kpi.change && (
                  <span
                    className={`inline-flex items-center font-bold ${
                      kpi.isPositive ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {kpi.change}
                  </span>
                )}
                <span className="font-medium text-slate-400">{kpi.subtext}</span>
              </div>
            </RouterLink>
          ))}
        </section>
      )}

      {/* 2.5 Mini Trend Charts Section (Recharts) */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Revenue & Platform Fee Trend AreaChart */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Xu hướng doanh thu & phí nền tảng ({overviewYear})
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Biến động dòng tiền đã xác nhận theo từng tháng trong năm
              </p>
            </div>
            <RouterLink
              to="/admin/analytics"
              className="text-xs font-semibold text-emerald-700 transition hover:text-emerald-800"
            >
              Phân tích chi tiết →
            </RouterLink>
          </div>

          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={trendData}
                margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="dashboardRevenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="dashboardFeeFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="month"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  stroke="#94a3b8"
                />
                <YAxis
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  stroke="#94a3b8"
                  tickFormatter={(value) =>
                    Number(value) >= 1000000
                      ? `${(Number(value) / 1000000).toFixed(1)}tr`
                      : `${Number(value) / 1000}k`
                  }
                />
                <Tooltip
                  formatter={(value) =>
                    `${new Intl.NumberFormat('vi-VN').format(Number(value || 0))}đ`
                  }
                  contentStyle={{
                    borderRadius: '0.75rem',
                    borderColor: '#e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Area
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="revenue"
                  name="Doanh thu"
                  stroke="#059669"
                  fill="url(#dashboardRevenueFill)"
                  strokeWidth={2}
                />
                <Area
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="platformFee"
                  name="Phí hệ thống"
                  stroke="#6366f1"
                  fill="url(#dashboardFeeFill)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Monthly Booking Volume Mini BarChart */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-1">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Lưu lượng đơn đặt dịch vụ</h2>
              <p className="mt-0.5 text-xs text-slate-500">Tổng đơn và đơn hoàn thành theo tháng</p>
            </div>
          </div>

          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={trendData}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="month"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  stroke="#94a3b8"
                />
                <YAxis
                  allowDecimals={false}
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  stroke="#94a3b8"
                />
                <Tooltip
                  formatter={(value) => `${value} đơn`}
                  contentStyle={{
                    borderRadius: '0.75rem',
                    borderColor: '#e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  isAnimationActive={false}
                  dataKey="bookings"
                  name="Tổng đơn"
                  fill="#cbd5e1"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  isAnimationActive={false}
                  dataKey="completed"
                  name="Hoàn thành"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* 3. Split Content Grid (3 columns: 2 for Recent Bookings, 1 for Top Staff) */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column (2/3 width) - Recent Bookings */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white shadow-2xs lg:col-span-2">
          <div>
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  5 đơn đặt dịch vụ mới nhất
                </h2>
                <p className="mt-0.5 text-xs font-medium text-slate-500">
                  Nhấn vào dòng đơn hàng để chuyển nhanh tới trang Quản lý đơn đặt dịch vụ
                </p>
              </div>
              <RouterLink
                to="/admin/bookings"
                className="text-xs font-semibold text-emerald-700 transition hover:text-emerald-900"
              >
                Xem tất cả đơn →
              </RouterLink>
            </div>

            {resource.loading ? (
              <TableSkeleton rows={5} columns={5} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="whitespace-nowrap px-4 py-3.5">Mã đơn</th>
                      <th className="whitespace-nowrap px-4 py-3.5">Khách hàng</th>
                      <th className="whitespace-nowrap px-4 py-3.5">Dịch vụ</th>
                      <th className="whitespace-nowrap px-4 py-3.5">Số tiền</th>
                      <th className="whitespace-nowrap px-4 py-3.5 text-right">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recentBookings.map((booking) => (
                      <tr
                        key={booking.id}
                        onClick={() => navigate('/admin/bookings')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            navigate('/admin/bookings')
                          }
                        }}
                        tabIndex={0}
                        role="link"
                        title={`Mở trang quản lý đơn đặt dịch vụ (#${booking.id})`}
                        className="cursor-pointer transition hover:bg-emerald-50/40 focus-visible:bg-emerald-50/40 focus-visible:outline-none"
                      >
                        <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-bold text-slate-800">
                          #{booking.id}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-slate-800">
                          {booking.customerName}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-medium text-emerald-700">
                          {booking.serviceName}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-bold text-slate-900">
                          {new Intl.NumberFormat('vi-VN').format(booking.amount)}đ
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none ${booking.statusStyle}`}
                          >
                            {booking.statusLabel}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {recentBookings.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-8 text-center text-xs text-slate-400"
                        >
                          Chưa có đơn đặt dịch vụ nào phát sinh.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-b-xl border-t border-slate-100 bg-slate-50/50 px-5 py-3">
            <p className="text-right text-xs font-medium text-slate-500">
              Dữ liệu được tổng hợp trực tiếp từ phân hệ Booking và Finance
            </p>
          </div>
        </section>

        {/* Right Column (1/3 width) - Top Staff */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white shadow-2xs lg:col-span-1">
          <div>
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Top 5 nhân viên xuất sắc
                </h2>
                <p className="mt-0.5 text-xs font-medium text-slate-500">
                  Nhấn vào nhân viên để xem hồ sơ chi tiết
                </p>
              </div>
              <RouterLink
                to="/admin/staff"
                className="text-xs font-semibold text-emerald-700 transition hover:text-emerald-900"
              >
                Tất cả Staff →
              </RouterLink>
            </div>

            {resource.loading ? (
              <div className="space-y-3 p-4">
                {Array.from({ length: 5 }, (_, idx) => (
                  <div
                    key={idx}
                    className="flex animate-pulse items-center justify-between rounded-lg p-2"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-slate-200/80" />
                      <div className="space-y-1.5">
                        <div className="h-3.5 w-28 rounded bg-slate-200/80" />
                        <div className="h-2.5 w-20 rounded bg-slate-100" />
                      </div>
                    </div>
                    <div className="h-4 w-14 rounded bg-slate-200/70" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 p-2">
                {topStaff.map((staff) => (
                  <button
                    key={staff.id}
                    type="button"
                    onClick={() =>
                      navigate(`/admin/staff?staffId=${encodeURIComponent(staff.id)}`)
                    }
                    className="flex w-full items-center justify-between rounded-lg p-3 text-left transition hover:bg-emerald-50/50"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-800 text-xs font-bold leading-none text-white shadow-2xs">
                        {staff.name
                          .split(' ')
                          .map((p) => p[0])
                          .slice(-2)
                          .join('')}
                      </span>
                      <div>
                        <p className="text-sm font-semibold leading-tight text-slate-800">
                          {staff.name}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-xs font-medium text-slate-400">
                          {staff.specialty}
                        </p>
                      </div>
                    </div>

                    <div className="whitespace-nowrap pl-2 text-right">
                      <div className="flex items-center justify-end gap-1 text-xs font-bold text-slate-800">
                        <span className="text-amber-500">★</span>
                        <span>{staff.rating.toFixed(1)}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] font-semibold text-emerald-700">
                        {staff.totalTrips} chuyến
                      </p>
                    </div>
                  </button>
                ))}
                {topStaff.length === 0 && (
                  <p className="px-4 py-8 text-center text-xs text-slate-400">
                    Chưa có dữ liệu nhân viên.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="rounded-b-xl border-t border-slate-100 bg-slate-50/50 px-5 py-3">
            <p className="text-center text-xs font-medium text-slate-500">
              Xếp hạng dựa trên đánh giá sao & tổng số chuyến hoàn thành
            </p>
          </div>
        </section>
      </div>
    </div>
  )
}

