import { useState } from 'react'
import { adminRequest } from '../../api/operations'
import { getCustomers, getStaff } from '../../api/identity'
import { useAdminResource } from '../../hooks/useAdminResource'
import ResourceStatus from './ResourceStatus'
import { FinanceCard, FinanceEmpty, FinanceIcon, FinancePagination, FinanceStatus } from '../../features/admin/transactions/FinanceUI'
import { inputClass, money, secondaryButton } from '../../features/admin/transactions/financeStyles'

type RawTopup = {
  id: number
  staffId?: number
  customerId?: number
  amount: number
  amountReceived: number
  status: string
  createdAt: string
  paidAt: string | null
  verifiedAt: string | null
}

type TopupRow = {
  key: string
  id: number
  actorType: 'STAFF' | 'CUSTOMER'
  actorId: number
  actorName: string
  actorPhone: string
  amount: number
  amountReceived: number
  status: string
  createdAt: string
  paidAt: string | null
  verifiedAt: string | null
}

type Capabilities = { topupEnabled: boolean; payoutEnabled: boolean; message: string }

const load = async () => {
  const [capabilities, staffTopups, customerTopups, staff, customers] = await Promise.all([
    adminRequest<Capabilities>('finance', '/payment-capabilities'),
    adminRequest<RawTopup[]>('finance', '/admin/topups'),
    adminRequest<RawTopup[]>('finance', '/admin/customer-topups').catch(() => [] as RawTopup[]),
    getStaff(),
    getCustomers(),
  ])
  const staffMap = new Map(staff.map((person) => [person.id, person]))
  const customerMap = new Map(customers.map((person) => [person.id, person]))

  const merged: TopupRow[] = [
    ...staffTopups.map((item) => {
      const id = Number(item.staffId ?? 0)
      const person = staffMap.get(String(id))
      return {
        key: `STAFF-${item.id}`,
        id: item.id,
        actorType: 'STAFF' as const,
        actorId: id,
        actorName: person?.fullName || '',
        actorPhone: person?.phone || '',
        amount: item.amount,
        amountReceived: item.amountReceived,
        status: item.status,
        createdAt: item.createdAt,
        paidAt: item.paidAt,
        verifiedAt: item.verifiedAt,
      }
    }),
    ...customerTopups.map((item) => {
      const id = Number(item.customerId ?? item.staffId ?? 0)
      const person = customerMap.get(String(id))
      return {
        key: `CUSTOMER-${item.id}`,
        id: item.id,
        actorType: 'CUSTOMER' as const,
        actorId: id,
        actorName: person?.fullName || '',
        actorPhone: person?.phone || '',
        amount: item.amount,
        amountReceived: item.amountReceived,
        status: item.status,
        createdAt: item.createdAt,
        paidAt: item.paidAt,
        verifiedAt: item.verifiedAt,
      }
    }),
  ].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))

  return { capabilities, topups: merged }
}

const labels: Record<string, string> = {
  CREATING: 'Đang tạo liên kết',
  PENDING: 'Chờ chuyển khoản',
  PAID: 'Đã nhận tiền',
  CANCELLED: 'Đã hủy',
  EXPIRED: 'Hết hạn',
  REVIEW: 'Cần đối soát',
}

export default function StaffTopupPanel() {
  const resource = useAdminResource(load, {
    capabilities: { topupEnabled: false, payoutEnabled: false, message: '' },
    topups: [] as TopupRow[],
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('ALL')
  const [actorFilter, setActorFilter] = useState<'ALL' | 'CUSTOMER' | 'STAFF'>('ALL')
  const [page, setPage] = useState(1)

  const visible = resource.data.topups.filter(
    (item) => (filter === 'ALL' || item.status === filter) && (actorFilter === 'ALL' || item.actorType === actorFilter)
  )
  const currentPage = Math.min(page, Math.max(1, Math.ceil(visible.length / 10)))
  const confirmed = visible.filter((item) => item.status === 'PAID').reduce((sum, item) => sum + item.amountReceived, 0)

  const refresh = async (item: TopupRow) => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const endpoint =
        item.actorType === 'CUSTOMER'
          ? `/admin/customer-topups/${item.id}/refresh`
          : `/admin/topups/${item.id}/refresh`
      await adminRequest('finance', endpoint, 'POST')
      resource.retry()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Chưa đối soát được.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <ResourceStatus {...resource} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-5">
          <span className="rounded-lg bg-slate-50 p-2.5 text-slate-500">
            <FinanceIcon name="bank" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-800">Nạp tiền ví qua payOS</h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">
              Tiền nạp được cộng tự động vào ví Khách hàng và ví Nhân viên sau khi payOS xác minh giao dịch thực tế.
            </p>
            <p className="mt-2 text-xs text-slate-400">
              Tiền nạp ví được theo dõi tách biệt với doanh thu dịch vụ để tránh tính trùng dòng tiền.
            </p>
          </div>
        </div>
        <div className="min-w-[240px] rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Tiền nạp đã xác nhận</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">
            {!resource.loading && !resource.error ? money(confirmed) : '—'}
          </p>
          <div className="mt-2">
            <FinanceStatus
              status={resource.data.capabilities.topupEnabled ? 'VERIFIED' : 'PENDING'}
              label={resource.data.capabilities.topupEnabled ? 'Đủ cấu hình kênh thu' : 'Chưa sẵn sàng'}
            />
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-rose-100 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </p>
      )}

      <FinanceCard
        title="Yêu cầu nạp tiền ví"
        description="Bao gồm toàn bộ giao dịch nạp ví của Khách hàng và Nhân viên."
        action={
          <button type="button" disabled={resource.loading || busy} onClick={resource.retry} className={secondaryButton}>
            <FinanceIcon name="refresh" className="h-4 w-4" />
            Tải lại
          </button>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/50 px-5 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="sr-only" htmlFor="topup-actor-filter">
              Đối tượng nạp tiền
            </label>
            <select
              id="topup-actor-filter"
              value={actorFilter}
              onChange={(event) => {
                setActorFilter(event.target.value as 'ALL' | 'CUSTOMER' | 'STAFF')
                setPage(1)
              }}
              className={`${inputClass} sm:w-[190px]`}
            >
              <option value="ALL">Tất cả đối tượng</option>
              <option value="CUSTOMER">Khách hàng</option>
              <option value="STAFF">Nhân viên</option>
            </select>

            <label className="sr-only" htmlFor="topup-filter">
              Trạng thái nạp tiền
            </label>
            <select
              id="topup-filter"
              value={filter}
              onChange={(event) => {
                setFilter(event.target.value)
                setPage(1)
              }}
              className={`${inputClass} sm:w-[210px]`}
            >
              <option value="ALL">Tất cả trạng thái</option>
              {Object.entries(labels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-slate-400">{visible.length} yêu cầu trong danh sách</p>
        </div>

        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-slate-100 text-xs text-slate-500">
              <tr>
                <th className="px-6 py-3.5">Yêu cầu</th>
                <th className="px-4 py-3.5">Đối tượng</th>
                <th className="px-4 py-3.5 text-right">Số tiền</th>
                <th className="px-4 py-3.5">Trạng thái</th>
                <th className="px-6 py-3.5 text-right">Đối soát</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.slice((currentPage - 1) * 10, currentPage * 10).map((item) => (
                <tr key={item.key} className="hover:bg-slate-50/70">
                  <td className="px-6 py-4">
                    <p className="font-mono text-xs font-medium">#{item.id}</p>
                    <p className="mt-1.5 text-xs text-slate-400">{new Date(item.createdAt).toLocaleString('vi-VN')}</p>
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          item.actorType === 'CUSTOMER'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-sky-50 text-sky-700'
                        }`}
                      >
                        {item.actorType === 'CUSTOMER' ? 'Khách hàng' : 'Nhân viên'}
                      </span>
                      <p className="font-medium text-slate-800">
                        {item.actorName || (item.actorType === 'CUSTOMER' ? `Khách hàng #${item.actorId}` : `Nhân viên #${item.actorId}`)}
                      </p>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {item.actorType === 'CUSTOMER' ? `Mã KH #${item.actorId}` : `Mã NV #${item.actorId}`}
                      {item.actorPhone ? ` · ${item.actorPhone}` : ''}
                    </p>
                  </td>
                  <td className="px-4 py-4 text-right">
                    <p className="font-semibold tabular-nums">{money(item.amount)}</p>
                    <p className="mt-1 text-xs text-slate-400">Đã nhận {money(item.amountReceived)}</p>
                  </td>
                  <td className="px-4 py-4">
                    <FinanceStatus status={item.status} label={labels[item.status]} />
                  </td>
                  <td className="px-6 py-4 text-right">
                    {item.status !== 'PAID' ? (
                      <button
                        disabled={busy || !resource.data.capabilities.topupEnabled}
                        onClick={() => void refresh(item)}
                        className={secondaryButton}
                      >
                        Kiểm tra payOS
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">
                        {item.verifiedAt ? new Date(item.verifiedAt).toLocaleString('vi-VN') : 'Đã xác nhận'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!resource.loading && !resource.error && !visible.length && (
          <FinanceEmpty
            title="Không có yêu cầu nạp tiền phù hợp"
            description="Các yêu cầu nạp ví của khách hàng và nhân viên sẽ hiển thị tại đây."
          />
        )}
        <FinancePagination page={currentPage} total={visible.length} onChange={setPage} />
      </FinanceCard>
    </div>
  )
}
