import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, Legend } from 'recharts'
import { emptyReportData, getReportData } from '../../api/reports'
import { useAdminResource } from '../../hooks/useAdminResource'
import { buildReport, formatReportValue, reportNames, reportSnapshot } from '../../features/admin/reports/reportModel'
import type { ReportPeriod, ReportSelection, ReportType } from '../../features/admin/reports/reportModel'
import ReportDialog from '../../features/admin/reports/ReportDialog'

const colors = ['#059669', '#2563eb', '#f59e0b', '#8b5cf6', '#f43f5e', '#0e7490']
function chartField(value: unknown, key: string): string | undefined {
  if (!value || typeof value !== 'object') return undefined
  const data = value as Record<string, unknown>
  if (typeof data[key] === 'string') return data[key]
  return data.payload && typeof data.payload === 'object' ? String((data.payload as Record<string, unknown>)[key] || '') : undefined
}
export default function AdminAnalytics() {
  const currentYear = Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date()))
  const [params, setParams] = useSearchParams()
  const requestedYear = Number(params.get('year'))
  const year = Number.isInteger(requestedYear) && requestedYear >= 2020 && requestedYear <= currentYear ? requestedYear : currentYear
  const requestedPeriod = params.get('period') ?? ''
  const period = /^(m([1-9]|1[0-2])|q[1-4])$/.test(requestedPeriod) ? requestedPeriod as ReportPeriod : 'year'
  const requestedReport = params.get('report')
  const linkedReport = requestedReport && Object.hasOwn(reportNames, requestedReport) ? requestedReport as ReportType : null
  const clearLinkedReport = useCallback(() => {
    if (!linkedReport) return
    setParams(previous => {
      const next = new URLSearchParams(previous)
      next.delete('report')
      return next
    }, { replace: true })
  }, [linkedReport, setParams])
  const updateRange = (field: 'year' | 'period', value: number | ReportPeriod) => {
    setParams(previous => {
      const next = new URLSearchParams(previous)
      next.set(field, String(value))
      next.delete('report')
      return next
    }, { replace: true })
  }
  return <AnalyticsContent key={year} year={year} period={period} currentYear={currentYear}
    linkedReport={linkedReport} onCloseLinkedReport={clearLinkedReport}
    onYear={value => updateRange('year', value)} onPeriod={value => updateRange('period', value)} />
}
function AnalyticsContent({ year, period, currentYear, linkedReport, onCloseLinkedReport, onYear, onPeriod }: {
  year: number; period: ReportPeriod; currentYear: number; linkedReport: ReportType | null; onCloseLinkedReport: () => void;
  onYear: (year: number) => void; onPeriod: (period: ReportPeriod) => void
}) {
  const loader = useCallback(() => getReportData(year), [year])
  const resource = useAdminResource(loader, emptyReportData)
  const [localSelection, setSelection] = useState<ReportSelection | null>(null), [exportType, setExportType] = useState<ReportType>('cashflow')
  const selection = linkedReport ? { type: linkedReport } : localSelection
  const close = useCallback(() => {
    setSelection(null)
    onCloseLinkedReport()
  }, [onCloseLinkedReport])
  const snapshot = reportSnapshot(resource.data, year, period)
  const ready = resource.loaded && !!resource.data.capturedAt
  const open = (type: ReportType, extra: Omit<ReportSelection, 'type'> = {}) => { if (ready) setSelection({ type, ...extra }) }
  const kpis = [
    { id: 'revenue' as const, title: 'Doanh thu đã xác nhận', value: formatReportValue(snapshot.totalKind('REVENUE'), 'money'), note: 'Thanh toán theo ngày xác nhận thu' },
    { id: 'fees' as const, title: 'Phí hệ thống đã quyết toán', value: formatReportValue(snapshot.totalKind('FEE'), 'money'), note: 'Phân bổ phí theo ngày quyết toán' },
    { id: 'completion' as const, title: 'Tỷ lệ hoàn thành đơn', value: snapshot.bookings.length ? formatReportValue(snapshot.completed.length * 100 / snapshot.bookings.length, 'percent') : 'Chưa có đơn', note: `${snapshot.completed.length}/${snapshot.bookings.length} đơn tạo trong kỳ` },
    { id: 'staff' as const, title: 'Nhân viên đang hoạt động', value: String(snapshot.activeStaff.length), note: 'Trạng thái tài khoản hiện tại' },
  ]
  const sectionTitle = (title: string, subtitle: string, type: ReportType) => <button type="button" disabled={!ready} onClick={() => open(type)} className="flex w-full flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 text-left disabled:opacity-50"><span><span className="block text-sm font-bold text-slate-900">{title}</span><span className="mt-1 block text-xs leading-5 text-slate-500">{subtitle}</span></span><span className="whitespace-nowrap text-xs font-semibold text-emerald-700">Xem chi tiết ↗</span></button>
  const report = selection && ready ? buildReport(resource.data, year, period, selection) : null
  return <div className="space-y-7">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Hiệu quả vận hành & dòng tiền</p><h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Thống kê & Báo cáo</h1><p className="mt-2 text-sm text-slate-500">Bấm vào thẻ, điểm dữ liệu hoặc nhóm trong biểu đồ để xem và xuất báo cáo riêng.</p></div><div className="flex flex-wrap gap-2"><select aria-label="Năm báo cáo" value={year} onChange={event => onYear(Number(event.target.value))} className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm">{Array.from({ length: currentYear - 2019 }, (_, index) => currentYear - index).map(value => <option key={value} value={value}>Năm {value}</option>)}</select><select aria-label="Kỳ báo cáo" value={period} onChange={event => { setSelection(null); onPeriod(event.target.value as ReportPeriod) }} className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="year">Cả năm</option><optgroup label="Theo tháng">{Array.from({ length: 12 }, (_, index) => index + 1).map(month => <option key={month} value={`m${month}`}>Tháng {month}</option>)}</optgroup><optgroup label="Theo quý">{[1, 2, 3, 4].map(quarter => <option key={quarter} value={`q${quarter}`}>Quý {quarter}</option>)}</optgroup></select><button type="button" disabled={resource.loading} onClick={resource.retry} className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold disabled:opacity-40">↻ Cập nhật</button></div></header>
    {resource.loading && <p role="status" className="text-sm text-slate-500">Đang tải báo cáo từ hệ thống…</p>}{resource.error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{resource.error} <button className="font-semibold underline" onClick={resource.retry}>Thử lại</button></p>}
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{kpis.map(kpi => <button key={kpi.id} type="button" disabled={!ready} onClick={() => open(kpi.id)} className="flex flex-col items-start justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-5 text-left shadow-2xs transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-50"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{kpi.title}</p><p className="w-full break-words text-2xl font-bold leading-tight tracking-tight text-slate-950 tabular-nums lg:text-3xl">{ready ? kpi.value : '—'}</p><p className="text-xs leading-5 text-slate-400">{kpi.note}</p></button>)}</section>
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">{sectionTitle('Dòng tiền thu - chi theo tháng', 'Bấm vào tháng để xem giao dịch đã xác nhận. Đơn vị: VND.', 'cashflow')}<div className="h-80"><ResponsiveContainer width="100%" height="100%"><AreaChart data={snapshot.monthly} onClick={event => { const month = Number(chartField(event, 'activeLabel')?.replace('T', '')); open('cashflow', month >= 1 && month <= 12 ? { month } : {}) }} margin={{ top: 10, right: 15, left: 15, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" /><XAxis dataKey="month" fontSize={12} tickLine={false} /><YAxis fontSize={11} tickLine={false} tickFormatter={value => `${Number(value) / 1000000}tr`} /><Tooltip formatter={value => formatReportValue(Number(value || 0), 'money')} /><Legend wrapperStyle={{ fontSize: 12 }} /><Area isAnimationActive={false} type="monotone" dataKey="revenue" name="Thu thanh toán" stroke="#059669" fill="#d1fae5" strokeWidth={2} /><Area isAnimationActive={false} type="monotone" dataKey="payout" name="Chi rút tiền" stroke="#2563eb" fill="#dbeafe" strokeWidth={2} /><Area isAnimationActive={false} type="monotone" dataKey="refunds" name="Chi hoàn tiền" stroke="#f59e0b" fill="#fef3c7" strokeWidth={2} /></AreaChart></ResponsiveContainer></div><p className="text-xs leading-5 text-slate-400">Biến động của thanh toán dịch vụ, rút tiền và hoàn tiền; không đồng nghĩa số dư ngân hàng hoặc lợi nhuận.</p></section>
    <div className="grid gap-5 xl:grid-cols-2"><section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">{sectionTitle('Cơ cấu doanh thu theo nhóm dịch vụ', 'Khoản thu đã xác nhận, theo nhóm trong danh mục thật.', 'services')}{snapshot.serviceGroups.length ? <div className="flex flex-col items-center gap-4 sm:flex-row"><div className="h-64 w-full sm:w-1/2"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie isAnimationActive={false} data={snapshot.serviceGroups} dataKey="amount" nameKey="name" innerRadius={55} outerRadius={88} paddingAngle={3} onClick={entry => open('services', { group: chartField(entry, 'group') })}>{snapshot.serviceGroups.map((row, index) => <Cell key={row.group} fill={colors[index % colors.length]} cursor="pointer" />)}</Pie><Tooltip formatter={value => formatReportValue(Number(value || 0), 'money')} /></PieChart></ResponsiveContainer></div><div className="w-full space-y-2 sm:w-1/2">{snapshot.serviceGroups.map((group, index) => <button key={group.group} type="button" onClick={() => open('services', { group: group.group })} className="flex w-full items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 text-left text-xs hover:bg-emerald-50"><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: colors[index % colors.length] }} /><span className="font-semibold text-slate-700">{group.name}</span></span><span className="text-right"><span className="block font-bold">{formatReportValue(group.value, 'percent')}</span><span className="mt-1 block whitespace-nowrap text-[11px] text-slate-400">{formatReportValue(group.amount, 'money')}</span></span></button>)}</div></div> : <p className="py-20 text-center text-sm text-slate-400">Chưa có khoản thu đã xác nhận trong kỳ.</p>}</section>
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">{sectionTitle('Top 5 khu vực có lượng đặt dịch vụ cao nhất', 'Bấm cột để xem đơn; báo cáo có đầy đủ mọi khu vực.', 'districts')}{snapshot.districts.length ? <div className="h-72"><ResponsiveContainer width="100%" height="100%"><BarChart layout="vertical" data={snapshot.districts.slice(0, 5)} margin={{ top: 10, right: 30, left: 30, bottom: 10 }}><XAxis type="number" allowDecimals={false} fontSize={12} /><YAxis dataKey="district" type="category" width={110} fontSize={11} /><Tooltip formatter={value => `${value} đơn đặt dịch vụ`} /><Bar isAnimationActive={false} dataKey="bookings" name="Số đơn" fill="#059669" radius={[0, 6, 6, 0]} cursor="pointer" onClick={entry => open('districts', { district: chartField(entry, 'district') })} /></BarChart></ResponsiveContainer></div> : <p className="py-20 text-center text-sm text-slate-400">Chưa có đơn đặt dịch vụ trong kỳ.</p>}</section></div>
    <section className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-5"><div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="font-bold">Xuất báo cáo riêng</h2><p className="mt-1 text-xs leading-5 text-slate-500">PDF, Excel đã định dạng và mẫu Excel trống có công thức tổng.</p></div><div className="flex flex-wrap gap-2"><select aria-label="Loại báo cáo xuất" value={exportType} onChange={event => setExportType(event.target.value as ReportType)} className="max-w-full rounded-lg border border-emerald-200 bg-white px-3 py-2.5 text-sm">{Object.entries(reportNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><button type="button" disabled={!ready} onClick={() => open(exportType)} className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40">Mở báo cáo & xuất tệp ↗</button></div></div></section>
    {ready && <p className="text-xs leading-5 text-slate-400">Dữ liệu cập nhật: {formatReportValue(resource.data.capturedAt, 'date')} · Báo cáo nhân viên phản ánh trạng thái tài khoản hiện tại.</p>}
    {report && <ReportDialog key={`${selection?.type}-${selection?.month || ''}-${selection?.group || ''}-${selection?.district || ''}`} report={report} onClose={close} />}
  </div>
}
