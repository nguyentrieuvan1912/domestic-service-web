import { useState } from 'react'
import { adminRequest, getAdminBookings } from '../../api/operations'
import { getCustomers, getStaff } from '../../api/identity'
import { useAdminResource } from '../../hooks/useAdminResource'
import ResourceStatus from './ResourceStatus'
import ManualWithdrawalTransfer from './ManualWithdrawalTransfer'
import { FinanceCard, FinanceEmpty, FinanceIcon, FinancePagination, FinanceStatus } from '../../features/admin/transactions/FinanceUI'
import { inputClass, money, primaryButton, quietButton, secondaryButton } from '../../features/admin/transactions/financeStyles'

type View = 'withdrawals' | 'reconciliation' | 'settings'
type Bank = { id: number; staffId: number; bankCode: string; bankName?: string; accountNumber: string; accountHolder: string; status: string; verificationProvider?: string; verifiedAt?: string | null; verifiedBy?: number | null; verifiedByName?: string | null; verificationNote?: string | null }
type Withdrawal = { id: number; staffId: number | null; customerId?: number | null; amount: number; status: string; requestedAt: string; bankAccount: string; automaticRequested?: boolean; payoutStatus?: string; payoutCheckedAt?: string; payoutTransactionState?: string; payoutMessage?: string; payoutProvider?: string; cancellationReason?: string; cancelledAt?: string; cancelledBy?: number }
type Adjustment = { id: number; kind: string; staff_id: number; amount: number; reason: string; status: string }
type Invoice = {
  id: number
  bookingId: number
  customerId?: number
  invoiceNumber: string
  subtotal?: number
  discountAmount?: number
  totalAmount: number
  staffAmount?: number
  platformFee?: number
  paymentMethod?: string
  status: string
  issuedAt?: string
}
type Capabilities = { configured: boolean; message: string; mode?: string }
type Connection = { balance: string; accountName: string; accountLast4: string; message?: string }
type AdminBooking = Awaited<ReturnType<typeof getAdminBookings>>[number]
type Approvals = {
  staffNames: Record<string, string>
  customerNames: Record<string, string>
  banks: Bank[]
  withdrawals: Withdrawal[]
  adjustments: Adjustment[]
  policy: { settings: { name: string; value: number }[] }
  invoices: Invoice[]
  bookings: AdminBooking[]
  capabilities: Capabilities | null
}
const initial: Approvals = {
  staffNames: {},
  customerNames: {},
  banks: [],
  withdrawals: [],
  adjustments: [],
  policy: { settings: [] },
  invoices: [],
  bookings: [],
  capabilities: null,
}
const loadWithdrawals = async (): Promise<Approvals> => {
  const [banks, withdrawals, capabilities, staff, customers] = await Promise.all([
    adminRequest<Bank[]>('finance', '/admin/bank-accounts'),
    adminRequest<Withdrawal[]>('finance', '/admin/withdrawals'),
    adminRequest<Capabilities>('finance', '/withdrawal-capabilities'),
    getStaff(),
    getCustomers(),
  ])
  return {
    ...initial,
    banks,
    withdrawals,
    capabilities,
    staffNames: Object.fromEntries(staff.map((person) => [person.id, person.fullName])),
    customerNames: Object.fromEntries(customers.map((person) => [person.id, person.fullName])),
  }
}
const loadReconciliation = async (): Promise<Approvals> => {
  const [adjustments, invoices, bookings, staff, customers] = await Promise.all([
    adminRequest<Adjustment[]>('finance', '/admin/adjustments'),
    adminRequest<Invoice[]>('finance', '/invoices'),
    getAdminBookings(),
    getStaff(),
    getCustomers(),
  ])
  return {
    ...initial,
    adjustments,
    invoices,
    bookings,
    staffNames: Object.fromEntries(staff.map((person) => [person.id, person.fullName])),
    customerNames: Object.fromEntries(customers.map((person) => [person.id, person.fullName])),
  }
}
const loadSettings = async (): Promise<Approvals> => {
  const [policy, capabilities] = await Promise.all([
    adminRequest<Approvals['policy']>('finance', '/admin/policy'),
    adminRequest<Capabilities>('finance', '/withdrawal-capabilities'),
  ])
  return { ...initial, policy, capabilities }
}
const loaders = { withdrawals: loadWithdrawals, reconciliation: loadReconciliation, settings: loadSettings }
const date = (value: string) => new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })
const paymentMethodLabel = (method?: string) => {
  if (method === 'WALLET') return 'Ví khách hàng'
  if (method === 'CASH') return 'Tiền mặt'
  if (method === 'BANK_TRANSFER_QR' || method === 'BANK_TRANSFER') return 'Chuyển khoản QR payOS'
  return 'Chưa xác định'
}
function recipient(value: string): { bank_code?: string; account_number?: string; account_holder?: string } {
  try {
    return JSON.parse(value || '{}')
  } catch {
    return {}
  }
}

export default function FinanceApprovalPanel({ view = 'withdrawals', onChange }: { view?: View; onChange?: () => void }) {
  const resource = useAdminResource(loaders[view], initial)
  const { banks, withdrawals, adjustments, invoices, bookings, capabilities, staffNames, customerNames } = resource.data
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [connection, setConnection] = useState<Connection | null>(null)
  const [manualId, setManualId] = useState<number | null>(null)
  const [filter, setFilter] = useState('ACTIVE')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [invoicePage, setInvoicePage] = useState(1)
  const [bookingPage, setBookingPage] = useState(1)
  const [adjustmentPage, setAdjustmentPage] = useState(1)
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null)
  const [dialog, setDialog] = useState<{ title: string; description: string; path: string } | null>(null)
  const [reason, setReason] = useState('')

  const retry = () => {
    resource.retry()
    onChange?.()
  }
  const act = async (path: string, method: string, body?: unknown) => {
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await adminRequest<{ message?: string }>('finance', path, method, body)
      setNotice(path.endsWith('/refresh') ? result.message || 'Đã kiểm tra trạng thái hiện tại.' : 'Đã lưu kết quả xử lý.')
      setDialog(null)
      setReason('')
      retry()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Chưa lưu được kết quả. Vui lòng kiểm tra lại.')
    } finally {
      setBusy(false)
    }
  }

  const bookingMap = new Map(bookings.map((item) => [item.id, item]))
  const active = withdrawals.filter((item) => ['PENDING', 'APPROVED', 'PROCESSING'].includes(item.status))
  const visible = withdrawals.filter(
    (item) =>
      (filter === 'ALL' || filter === 'ACTIVE'
        ? filter === 'ALL' || ['PENDING', 'APPROVED', 'PROCESSING'].includes(item.status)
        : item.status === filter) &&
      (!search.trim() ||
        [
          String(item.id),
          String(item.staffId ?? ''),
          String(item.customerId ?? ''),
          staffNames[String(item.staffId)] || '',
          customerNames[String(item.customerId)] || '',
          item.bankAccount,
        ]
          .join(' ')
          .toLocaleLowerCase('vi-VN')
          .includes(search.trim().toLocaleLowerCase('vi-VN')))
  )
  const currentPage = Math.min(page, Math.max(1, Math.ceil(visible.length / 10)))
  const manual = capabilities?.mode === 'SEPAY_MANUAL'
  const sourceCard = (
    <FinanceCard
      title={manual ? 'Nguồn chi · TPBank + SePay' : 'Nguồn chi · payOS'}
      description={manual ? 'Chuyển khoản bằng app ngân hàng, xác minh tiền ra qua SePay.' : 'Kiểm tra kết nối trước khi gửi lệnh chuyển tiền.'}
      action={
        <FinanceStatus
          status={capabilities?.configured ? 'VERIFIED' : 'PENDING'}
          label={resource.loading ? 'Đang kiểm tra' : !capabilities ? 'Chưa có dữ liệu' : capabilities.configured ? 'Đủ cấu hình' : 'Chưa sẵn sàng'}
        />
      }
    >
      <div className="space-y-4 px-5 py-4 sm:px-6">
        <p className={`text-sm leading-6 text-slate-500 ${view === 'withdrawals' && capabilities?.configured ? 'hidden' : ''}`}>
          {capabilities?.message || (resource.loading ? 'Đang kiểm tra cấu hình…' : 'Chưa tải được trạng thái nguồn chi.')}
        </p>
        <button
          type="button"
          disabled={busy || !capabilities?.configured}
          className={secondaryButton}
          onClick={async () => {
            if (busy) return
            setBusy(true)
            setError('')
            try {
              setConnection(await adminRequest<Connection>('finance', '/admin/payouts/connection'))
            } catch (cause) {
              setError(cause instanceof Error ? cause.message : 'Chưa xác minh được nguồn chi.')
            } finally {
              setBusy(false)
            }
          }}
        >
          <FinanceIcon name="bank" className="h-4 w-4" />
          Kiểm tra kết nối và nguồn chi
        </button>
        {connection && (
          <div className="grid gap-3 rounded-lg border border-emerald-100 bg-emerald-50/40 p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs text-slate-500">Tài khoản đã đối chiếu</p>
              <p className="mt-1 break-words text-sm font-medium text-slate-800">
                {connection.accountName} · ****{connection.accountLast4}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Số dư đồng bộ</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900">
                {connection.balance !== '' && Number.isFinite(Number(connection.balance)) ? money(Number(connection.balance)) : 'Chưa có dữ liệu'}
              </p>
            </div>
            <p className="text-xs leading-5 text-slate-500 sm:col-span-2">
              Kiểm tra số dư khả dụng trên ứng dụng ngân hàng trước khi chuyển tiền.
            </p>
          </div>
        )}
      </div>
    </FinanceCard>
  )

  const cashOrSettlement = bookings.filter((item) => item.status === 'COMPLETED' && !invoices.some((invoice) => String(invoice.bookingId) === item.id))
  const currentInvoicePage = Math.min(invoicePage, Math.max(1, Math.ceil(invoices.length / 10)))
  const currentBookingPage = Math.min(bookingPage, Math.max(1, Math.ceil(cashOrSettlement.length / 10)))
  const currentAdjustmentPage = Math.min(adjustmentPage, Math.max(1, Math.ceil(adjustments.length / 10)))
  const selectedBooking = selectedInvoice ? bookingMap.get(String(selectedInvoice.bookingId)) : undefined

  return (
    <div className="space-y-5">
      <ResourceStatus {...resource} />
      {error && (
        <p role="alert" className="rounded-lg border border-rose-100 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {notice}
        </p>
      )}

      {view === 'withdrawals' && (
        <>
          {sourceCard}
          <div className="space-y-4">
            <FinanceCard
              title="Yêu cầu rút tiền"
              description="Theo dõi lệnh rút tiền tự động của Khách hàng và Nhân viên qua payOS."
              action={
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${active.length ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-500'}`}>
                  {resource.loading ? '—' : active.length} đang xử lý
                </span>
              }
            >
              <div className="flex flex-wrap gap-3 border-b border-slate-100 bg-slate-50/50 px-5 py-3">
                <select
                  aria-label="Lọc yêu cầu rút"
                  value={filter}
                  className={`${inputClass} sm:max-w-[190px]`}
                  onChange={(event) => {
                    setFilter(event.target.value)
                    setPage(1)
                  }}
                >
                  <option value="ACTIVE">Đang xử lý</option>
                  <option value="ALL">Tất cả yêu cầu</option>
                  <option value="PENDING">Chờ duyệt</option>
                  <option value="APPROVED">Chờ chuyển tiền</option>
                  <option value="PROCESSING">Đang đối soát</option>
                  <option value="PAID">Đã chuyển tiền</option>
                  <option value="REJECTED">Đã từ chối</option>
                  <option value="FAILED">Thất bại</option>
                  <option value="CANCELLED">Đã hủy</option>
                </select>
                <input
                  aria-label="Tìm yêu cầu rút"
                  className={`${inputClass} min-w-0 sm:w-auto sm:flex-1`}
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value)
                    setPage(1)
                  }}
                  placeholder="Mã yêu cầu, tên khách hàng/nhân viên hoặc tài khoản…"
                />
              </div>
              {visible.slice((currentPage - 1) * 10, currentPage * 10).map((item) => {
                const bank = recipient(item.bankAccount)
                const actorLabel = item.customerId
                  ? `${customerNames[String(item.customerId)] || 'Khách hàng'} · Mã KH #${item.customerId}`
                  : `${staffNames[String(item.staffId)] || 'Không tìm thấy hồ sơ nhân viên'} · Mã NV #${item.staffId}`
                return (
                  <article key={item.id} className="space-y-3 border-b border-slate-100 px-5 py-5 last:border-b-0 sm:px-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-slate-900">
                          Yêu cầu #{item.id}
                          <span className="ml-2 text-xs font-normal text-slate-400">{actorLabel}</span>
                        </p>
                        <p className="mt-1 text-xs text-slate-400">{date(item.requestedAt)}</p>
                      </div>
                      <div className="text-right">
                        <p className="mb-2 text-lg font-semibold tabular-nums text-slate-900">{money(item.amount)}</p>
                        <FinanceStatus
                          status={item.payoutStatus === 'REVIEW' ? 'REVIEW' : item.status}
                          label={
                            item.automaticRequested && item.status === 'APPROVED'
                              ? 'Chờ gửi lệnh tự động'
                              : item.status === 'PROCESSING' && item.payoutStatus !== 'REVIEW'
                                ? 'Ngân hàng đang xử lý'
                                : undefined
                          }
                        />
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-50 px-3.5 py-3 text-sm">
                      <p className="break-words font-medium text-slate-700">{bank.account_holder || 'Thiếu tên người nhận'}</p>
                      <p className="mt-1 break-words text-xs text-slate-500">
                        Ngân hàng {banks.find((account) => account.bankCode === bank.bank_code)?.bankName || bank.bank_code || 'Chưa xác định ngân hàng'} · Tài khoản {bank.account_number || '—'}
                      </p>
                    </div>
                    {item.status === 'CANCELLED' && (
                      <p className="text-xs leading-5 text-slate-500">
                        {item.cancellationReason || 'Người dùng đã hủy và hoàn khoản giữ về ví.'}
                        {item.cancelledAt ? ' · ' + date(item.cancelledAt) : ''}
                      </p>
                    )}
                    {item.payoutCheckedAt && (
                      <p className="text-xs text-slate-400">
                        Kiểm tra gần nhất: {date(item.payoutCheckedAt)}
                        {item.payoutTransactionState ? ` · payOS: ${item.payoutTransactionState}` : ''}
                      </p>
                    )}
                    {item.payoutMessage && <p className="text-xs leading-5 text-slate-500">{item.payoutMessage}</p>}
                    <div className="flex flex-wrap gap-2">
                      {item.status === 'PENDING' && (
                        <button disabled={busy} className={primaryButton} onClick={() => void act('/admin/withdrawals/' + item.id, 'PATCH', { status: 'APPROVED' })}>
                          Duyệt yêu cầu
                        </button>
                      )}
                      {item.status === 'APPROVED' &&
                        !item.automaticRequested &&
                        (manual ? (
                          <button
                            disabled={busy || !capabilities?.configured}
                            className={primaryButton}
                            onClick={async () => {
                              if (busy) return
                              setBusy(true)
                              setError('')
                              try {
                                await adminRequest('finance', '/admin/withdrawals/' + item.id + '/manual-transfer', 'POST')
                                setManualId(item.id)
                                retry()
                              } catch (cause) {
                                setError(cause instanceof Error ? cause.message : 'Chưa mở được QR.')
                              } finally {
                                setBusy(false)
                              }
                            }}
                          >
                            Mở QR chuyển khoản
                          </button>
                        ) : (
                          <button
                            disabled={busy || !capabilities?.configured}
                            className={primaryButton}
                            onClick={() => {
                              if (window.confirm(`Chuyển tiền thật ${money(item.amount)} tới ${bank.account_holder} · ${bank.account_number}?`))
                                void act('/admin/withdrawals/' + item.id + '/payout', 'POST', { confirmed: true })
                            }}
                          >
                            Chuyển tiền qua payOS
                          </button>
                        ))}
                      {['PENDING', 'APPROVED'].includes(item.status) && (
                        <button
                          disabled={busy}
                          className={quietButton}
                          onClick={() => {
                            setReason('')
                            setDialog({
                              title: 'Từ chối yêu cầu rút #' + item.id,
                              path: '/admin/withdrawals/' + item.id,
                              description: 'Khoản giữ sẽ được hoàn về số dư khả dụng sau khi lưu kết quả từ chối.',
                            })
                          }}
                        >
                          Từ chối
                        </button>
                      )}
                      {item.payoutProvider === 'SEPAY' && (
                        <button disabled={busy} className={secondaryButton} onClick={() => setManualId(item.id)}>
                          Xem chuyển khoản
                        </button>
                      )}
                      {item.status === 'PROCESSING' && (
                        <button disabled={busy || !capabilities?.configured} className={secondaryButton} onClick={() => void act('/admin/withdrawals/' + item.id + '/refresh', 'POST')}>
                          Đối soát giao dịch
                        </button>
                      )}
                    </div>
                  </article>
                )
              })}
              {!resource.loading && !resource.error && !visible.length && (
                <FinanceEmpty title="Không có yêu cầu trong mục này" description="Yêu cầu mới sẽ hiển thị tại đây. Chọn Tất cả yêu cầu để xem lịch sử." />
              )}
              <FinancePagination page={currentPage} total={visible.length} onChange={setPage} />
            </FinanceCard>
          </div>
        </>
      )}

      {view === 'settings' && (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          {sourceCard}
          <FinanceCard title="Chia thu nhập tự động" description="Áp dụng khi đơn hoàn thành đủ minh chứng trước và sau.">
            <div className="space-y-4 p-6">
              <p className="text-lg font-semibold text-emerald-700">Nhân viên 80% · Nền tảng 20%</p>
              <p className="text-sm leading-6 text-slate-500">
                Đơn chuyển khoản và ví tự ghi thu nhập khi hoàn thành. Đơn tiền mặt trừ phần tiền của mỗi nhân viên lúc nhận ca; nhân viên xác nhận đã thu tiền trước khi hoàn tất để được cộng lại 80%. Hệ thống tự sinh chứng từ quyết toán.
              </p>
            </div>
          </FinanceCard>
        </div>
      )}

      {view === 'reconciliation' && (
        <>
          <FinanceCard
            title="Chứng từ quyết toán tự động"
            description="Lưu vết toàn bộ đơn hoàn thành đã chia doanh thu 80% nhân viên / 20% nền tảng. Nhấn vào từng dòng để xem chi tiết."
          >
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-slate-100 text-xs text-slate-500">
                  <tr>
                    <th className="px-6 py-3.5">Chứng từ</th>
                    <th className="px-4 py-3.5">Đơn dịch vụ</th>
                    <th className="px-4 py-3.5">Khách hàng</th>
                    <th className="px-4 py-3.5 text-right">Thợ (80%) / Sàn (20%)</th>
                    <th className="px-4 py-3.5 text-right">Tổng tiền</th>
                    <th className="px-6 py-3.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.slice((currentInvoicePage - 1) * 10, currentInvoicePage * 10).map((item) => {
                    const booking = bookingMap.get(String(item.bookingId))
                    const customerLabel =
                      booking?.customerName || (item.customerId ? customerNames[String(item.customerId)] || `Khách hàng #${item.customerId}` : '—')
                    return (
                      <tr
                        key={item.id}
                        onClick={() => setSelectedInvoice(item)}
                        className="cursor-pointer transition hover:bg-slate-50/80"
                      >
                        <td className="px-6 py-4">
                          <p className="font-mono text-xs font-semibold text-slate-800">{item.invoiceNumber}</p>
                          {item.issuedAt && <p className="mt-1 text-xs text-slate-400">{date(item.issuedAt)}</p>}
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-mono text-xs font-semibold text-emerald-700">
                            {booking?.bookingCode || `#${item.bookingId}`}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">{booking?.serviceName || `ID đơn #${item.bookingId}`}</p>
                        </td>
                        <td className="px-4 py-4">
                          <p className="text-sm font-medium text-slate-800">{customerLabel}</p>
                          <p className="mt-0.5 text-xs text-slate-400">{paymentMethodLabel(item.paymentMethod || booking?.paymentMethod)}</p>
                        </td>
                        <td className="px-4 py-4 text-right tabular-nums">
                          <p className="text-xs font-semibold text-emerald-700">{money(item.staffAmount ?? 0)}</p>
                          <p className="mt-0.5 text-xs text-slate-400">Phí sàn {money(item.platformFee ?? 0)}</p>
                        </td>
                        <td className="px-4 py-4 text-right">
                          <p className="font-semibold tabular-nums text-slate-900">{money(item.totalAmount)}</p>
                          <div className="mt-1">
                            <FinanceStatus status={item.status} label={item.status === 'PAID' ? 'Đã quyết toán' : undefined} />
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation()
                              setSelectedInvoice(item)
                            }}
                            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-600 hover:text-white"
                          >
                            Chi tiết
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {!resource.loading && !resource.error && !invoices.length && (
              <FinanceEmpty title="Chưa có chứng từ quyết toán" description="Chứng từ sẽ tự động tạo khi có đơn dịch vụ hoàn thành." />
            )}
            <FinancePagination page={currentInvoicePage} total={invoices.length} onChange={setInvoicePage} />
          </FinanceCard>

          <FinanceCard
            title="Giám sát đơn chờ ghi sổ tự động"
            description="Hệ thống tự chia thu nhập ngay khi đơn hoàn tất; chỉ các đơn gặp gián đoạn mạng đang tự thử lại mới hiển thị tại đây."
          >
            <div className="divide-y divide-slate-100">
              {cashOrSettlement.slice((currentBookingPage - 1) * 10, currentBookingPage * 10).map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6">
                  <div>
                    <p className="text-sm font-medium text-slate-800">
                      <span className="font-mono text-emerald-700">{item.bookingCode || `#${item.id}`}</span> · {item.serviceName}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {money(item.totalAmount)} · {paymentMethodLabel(item.paymentMethod)}
                    </p>
                  </div>
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                    {item.settlementStatus === 'RETRYING' ? 'Hệ thống đang tự thử lại' : 'Chờ hệ thống ghi sổ'}
                  </span>
                </div>
              ))}
            </div>
            {!resource.loading && !resource.error && !cashOrSettlement.length && (
              <FinanceEmpty
                title="Tất cả đơn hoàn thành đã được quyết toán tự động"
                description="Không có đơn nào bị kẹt hay chờ ghi sổ thủ công."
              />
            )}
            <FinancePagination page={currentBookingPage} total={cashOrSettlement.length} onChange={setBookingPage} />
          </FinanceCard>

          <FinanceCard title="Thưởng & phạt nhân viên" description="Các khoản điều chỉnh thu nhập thực tế từ khen thưởng hoặc kỷ luật.">
            <div className="divide-y divide-slate-100">
              {adjustments.slice((currentAdjustmentPage - 1) * 10, currentAdjustmentPage * 10).map((item) => (
                <div key={item.kind + item.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800">
                      {['BONUS', 'REWARD'].includes(item.kind) ? 'Thưởng' : item.kind === 'PENALTY' ? 'Phạt' : item.kind} #{item.id} ·{' '}
                      {staffNames[String(item.staff_id)] || 'Không tìm thấy hồ sơ nhân viên'}{' '}
                      <span className="text-xs font-normal text-slate-400">(Mã NV #{item.staff_id})</span>
                    </p>
                    <p className="mt-1 break-words text-sm text-slate-500">{item.reason}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-sm font-semibold tabular-nums">{money(item.amount)}</span>
                    <FinanceStatus status={item.status} />
                    {item.status === 'PENDING' && (
                      <button disabled={busy} className={secondaryButton} onClick={() => void act('/admin/adjustments/' + item.kind + '/' + item.id + '/apply', 'POST')}>
                        Duyệt ghi sổ
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {!resource.loading && !resource.error && !adjustments.length && (
              <FinanceEmpty title="Chưa có khoản thưởng hoặc phạt phát sinh" />
            )}
            <FinancePagination page={currentAdjustmentPage} total={adjustments.length} onChange={setAdjustmentPage} />
          </FinanceCard>
        </>
      )}

      {selectedInvoice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="invoice-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
          onMouseDown={(event) => event.target === event.currentTarget && setSelectedInvoice(null)}
        >
          <div className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50 px-6 py-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Chứng từ quyết toán tự động</p>
                <h2 id="invoice-detail-title" className="mt-1 break-all font-mono text-base font-bold text-slate-900">
                  {selectedInvoice.invoiceNumber}
                </h2>
                {selectedInvoice.issuedAt && <p className="mt-1 text-xs text-slate-500">Phát hành: {date(selectedInvoice.issuedAt)}</p>}
              </div>
              <button
                type="button"
                aria-label="Đóng chi tiết chứng từ"
                onClick={() => setSelectedInvoice(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-xl text-slate-400 transition hover:bg-slate-200 hover:text-slate-900"
              >
                ×
              </button>
            </header>
            <div className="max-h-[75vh] space-y-5 overflow-y-auto px-6 py-5 text-sm">
              <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-500">Mã đơn dịch vụ</p>
                  <p className="mt-0.5 font-mono font-semibold text-emerald-700">
                    {selectedBooking?.bookingCode || `#${selectedInvoice.bookingId}`}
                  </p>
                  {selectedBooking?.bookingCode && <p className="text-[11px] text-slate-400">ID hệ thống #{selectedInvoice.bookingId}</p>}
                </div>
                <div>
                  <p className="text-xs text-slate-500">Trạng thái quyết toán</p>
                  <div className="mt-1">
                    <FinanceStatus status={selectedInvoice.status} label={selectedInvoice.status === 'PAID' ? 'Đã quyết toán & thanh toán' : undefined} />
                  </div>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Dịch vụ</p>
                  <p className="mt-0.5 font-medium text-slate-900">{selectedBooking?.serviceName || '—'}</p>
                  {selectedBooking && (
                    <p className="text-xs text-slate-500">
                      {selectedBooking.bookingDate} ({selectedBooking.bookingTime})
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-xs text-slate-500">Phương thức thanh toán</p>
                  <p className="mt-0.5 font-medium text-slate-900">
                    {paymentMethodLabel(selectedInvoice.paymentMethod || selectedBooking?.paymentMethod)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Khách hàng</p>
                  <p className="mt-0.5 font-medium text-slate-900">
                    {selectedBooking?.customerName ||
                      (selectedInvoice.customerId ? customerNames[String(selectedInvoice.customerId)] || `Khách hàng #${selectedInvoice.customerId}` : '—')}
                  </p>
                  {selectedBooking?.customerPhone && <p className="text-xs text-slate-500">{selectedBooking.customerPhone}</p>}
                </div>
                <div>
                  <p className="text-xs text-slate-500">Nhân viên thực hiện</p>
                  <p className="mt-0.5 font-medium text-slate-900">
                    {selectedBooking?.assignedStaff?.length
                      ? selectedBooking.assignedStaff.map((s) => s.name).join(', ')
                      : selectedBooking?.staffName || '—'}
                  </p>
                </div>
                {selectedBooking?.address && (
                  <div className="sm:col-span-2">
                    <p className="text-xs text-slate-500">Địa chỉ thực hiện</p>
                    <p className="mt-0.5 text-slate-700">{selectedBooking.address}</p>
                  </div>
                )}
              </div>

              <div className="space-y-2.5 rounded-xl border border-emerald-100 bg-emerald-50/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">Chi tiết phân bổ dòng tiền</p>
                <div className="flex justify-between text-slate-600">
                  <span>Tạm tính dịch vụ</span>
                  <span className="font-medium tabular-nums">{money(selectedInvoice.subtotal ?? selectedInvoice.totalAmount)}</span>
                </div>
                {Number(selectedInvoice.discountAmount ?? 0) > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Giảm giá khuyến mãi</span>
                    <span className="font-medium tabular-nums text-rose-600">-{money(selectedInvoice.discountAmount ?? 0)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-emerald-200/70 pt-2.5 text-base font-bold text-slate-900">
                  <span>Tổng khách thanh toán</span>
                  <span className="tabular-nums">{money(selectedInvoice.totalAmount)}</span>
                </div>
                <div className="flex justify-between pt-1 text-emerald-800">
                  <span>Thu nhập cộng ví nhân viên (80%)</span>
                  <span className="font-semibold tabular-nums">{money(selectedInvoice.staffAmount ?? 0)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Phí dịch vụ nền tảng (20%)</span>
                  <span className="font-semibold tabular-nums">{money(selectedInvoice.platformFee ?? 0)}</span>
                </div>
              </div>
            </div>
            <footer className="flex justify-end border-t border-slate-200 bg-white px-6 py-3.5">
              <button type="button" className={secondaryButton} onClick={() => setSelectedInvoice(null)}>
                Đóng
              </button>
            </footer>
          </div>
        </div>
      )}

      {manualId !== null && <ManualWithdrawalTransfer id={manualId} onClose={() => { setManualId(null); retry() }} onSaved={retry} />}
      {dialog && (
        <div role="dialog" aria-modal="true" aria-labelledby="finance-action-title" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <form
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
            onSubmit={(event) => {
              event.preventDefault()
              void act(dialog.path, 'PATCH', { status: 'REJECTED', reason })
            }}
          >
            <h2 id="finance-action-title" className="text-lg font-semibold">
              {dialog.title}
            </h2>
            <p className="mt-3 break-words text-sm leading-6 text-slate-500">{dialog.description}</p>
            <label className="mt-5 block text-sm font-medium text-slate-700">
              Lý do từ chối
              <textarea required minLength={1} maxLength={2000} rows={4} value={reason} onChange={(event) => setReason(event.target.value)} className={`${inputClass} mt-2 resize-y`} />
            </label>
            {error && (
              <p role="alert" className="mt-3 text-sm text-rose-700">
                {error}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <button disabled={busy} type="button" className={secondaryButton} onClick={() => setDialog(null)}>
                Đóng
              </button>
              <button disabled={busy} className={primaryButton}>
                {busy ? 'Đang lưu…' : 'Xác nhận lưu'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
