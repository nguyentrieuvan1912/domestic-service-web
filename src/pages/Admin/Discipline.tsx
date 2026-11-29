import { useMemo, useRef, useState } from 'react'
import { getStaff } from '../../api/identity'
import { adminRequest, dateTime } from '../../api/operations'
import AdminPagination from '../../components/admin/AdminPagination'
import { TableSkeleton } from '../../components/admin/AdminSkeleton'
import { useAdminToast } from '../../components/admin/AdminToast'
import { useAdminResource } from '../../hooks/useAdminResource'

type Policy = {
  no_show_enabled: boolean
  grace_minutes: number
  penalty_amount: number
  completion_bonus: number
  effective_from: string
}
type Action = {
  id: number
  staff_id: number
  booking_id?: number
  kind: string
  violation_code: string
  violation_number?: number
  amount: number
  reason: string
  source: string
  status: string
  created_at: string
  applied_at?: string
  created_by?: number
  ledger_id?: number
  evidence: string
}
type Remediation = {
  id: number
  booking_code: string
  staff_id: number
  finance_synced: boolean
  voucher_synced: boolean
  refund_synced: boolean
  refund_amount: number
  voucher_code?: string
  last_error?: string
  occurred_at: string
}
type PolicyAudit = {
  id: number
  actor_id: number
  before_value: string
  after_value: string
  created_at: string
}

const PAGE_SIZE = 12

const load = async () => {
  const [staff, actions, policy, remediations, policyAudits] = await Promise.all([
    getStaff(),
    adminRequest<Action[]>('finance', '/admin/discipline'),
    adminRequest<Policy>('finance', '/admin/discipline/policy'),
    adminRequest<Remediation[]>('booking', '/admin/forgotten-jobs'),
    adminRequest<PolicyAudit[]>('finance', '/admin/discipline/policy/history'),
  ])
  return {
    staff,
    actions,
    policy: policy as Policy | null,
    remediations,
    policyAudits,
  }
}

const money = (amount: number) => amount.toLocaleString('vi-VN') + ' đ'
const kinds: Record<string, string> = {
  REWARD: 'Thưởng trực tiếp',
  PENALTY: 'Phạt trực tiếp',
  WARNING: 'Cảnh báo',
  WARN_THEN_PENALTY: 'Cảnh báo, trừ từ lần 3',
}
const statuses: Record<string, string> = {
  WARNING: 'Đã ghi cảnh báo',
  PENDING_FUNDS: 'Chờ ví đủ tiền',
  APPLIED: 'Đã ghi sổ ví',
}

export default function Discipline() {
  const toast = useAdminToast()
  const resource = useAdminResource(load, {
    staff: [],
    actions: [],
    policy: null,
    remediations: [],
    policyAudits: [],
  })
  const [tab, setTab] = useState<'history' | 'policy'>('history')
  const [form, setForm] = useState(false)
  const [selected, setSelected] = useState<Action | null>(null)
  const [employee, setEmployee] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [kind, setKind] = useState('REWARD')
  const [amount, setAmount] = useState('5000')
  const [reason, setReason] = useState('')
  const [code, setCode] = useState('FORGOTTEN_JOB')
  const [policyDraft, setPolicyDraft] = useState<Policy | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const request = useRef({ key: '', signature: '' })
  const running = useRef(false)

  const name = (id: number) =>
    resource.data.staff.find((p) => p.id === String(id))?.fullName ||
    `Không tìm thấy hồ sơ #${id}`

  const policy = policyDraft || resource.data.policy

  const rows = useMemo(() => {
    return resource.data.actions.filter(
      (a) =>
        (!status || a.status === status) &&
        `${resource.data.staff.find((p) => p.id === String(a.staff_id))?.fullName || `Không tìm thấy hồ sơ #${a.staff_id}`} ${a.staff_id} ${a.reason} ${a.booking_id || ''}`
          .toLocaleLowerCase('vi')
          .includes(query.toLocaleLowerCase('vi'))
    )
  }, [resource.data.actions, resource.data.staff, status, query])

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return rows.slice(start, start + PAGE_SIZE)
  }, [rows, currentPage])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (running.current) return
    const payload = {
      staffId: Number(employee),
      kind,
      amount: Number(amount),
      reason,
      violationCode: kind === 'REWARD' ? 'ADMIN_REWARD' : code,
    }
    const signature = JSON.stringify(payload)
    if (request.current.signature !== signature) {
      request.current = { signature, key: crypto.randomUUID() }
    }
    running.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const saved = await adminRequest<Action>('finance', '/admin/discipline', 'POST', {
        ...payload,
        requestKey: request.current.key,
      })
      const msg = `Lệnh #${saved.id}: ${statuses[saved.status]}.`
      setNotice(msg)
      toast.success(msg)
      setForm(false)
      setReason('')
      request.current = { key: '', signature: '' }
      resource.retry()
    } catch (cause) {
      const errMsg = cause instanceof Error ? cause.message : 'Chưa ghi được lệnh.'
      setError(errMsg)
      toast.error(errMsg)
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  const savePolicy = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!policy || running.current) return
    running.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await adminRequest('finance', '/admin/discipline/policy', 'PUT', {
        noShowEnabled: policy.no_show_enabled,
        graceMinutes: policy.grace_minutes,
        penaltyAmount: policy.penalty_amount,
        completionBonus: policy.completion_bonus,
      })
      setPolicyDraft(null)
      const msg = 'Đã lưu cấu hình và lịch sử thay đổi.'
      setNotice(msg)
      toast.success(msg)
      resource.retry()
    } catch (cause) {
      const errMsg = cause instanceof Error ? cause.message : 'Chưa lưu được cấu hình.'
      setError(errMsg)
      toast.error(errMsg)
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm'

  return (
    <div className="w-full min-w-0 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
            Ví nhân viên & kỷ luật vận hành
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Quản lý thưởng & phạt
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Chủ động phát thưởng, xử lý vi phạm và theo dõi các lệnh tự động.
          </p>
        </div>
        <button
          disabled={resource.loading || !!resource.error}
          onClick={() => {
            setForm(true)
            setError('')
          }}
          className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-emerald-700 disabled:opacity-40"
        >
          + Tạo lệnh thưởng / phạt
        </button>
      </header>

      {(error || resource.error) && (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
          {error || resource.error}{' '}
          <button onClick={resource.retry} className="underline">
            Thử lại
          </button>
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          [
            'Cảnh báo đã lưu',
            resource.data.actions.filter((a) => a.status === 'WARNING').length,
          ],
          [
            'Lệnh đã ghi sổ',
            resource.data.actions.filter((a) => a.status === 'APPLIED').length,
          ],
          [
            'Chờ ví đủ tiền',
            resource.data.actions.filter((a) => a.status === 'PENDING_FUNDS').length,
          ],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {label}
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-900 lg:text-3xl">{value}</p>
          </div>
        ))}
      </div>

      {/* Horizontal Sub-tabs Navigation (border-b-2) */}
      <nav
        aria-label="Các mục thưởng phạt"
        className="flex gap-5 overflow-x-auto border-b border-slate-200 sm:gap-7"
      >
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`relative inline-flex shrink-0 items-center whitespace-nowrap border-b-2 px-0.5 py-3 text-sm font-semibold transition ${
            tab === 'history'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <span>Lịch sử & đối chiếu</span>
          <span
            className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
              tab === 'history'
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {resource.data.actions.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTab('policy')}
          className={`relative inline-flex shrink-0 items-center whitespace-nowrap border-b-2 px-0.5 py-3 text-sm font-semibold transition ${
            tab === 'policy'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <span>Thiết lập tự động</span>
        </button>
      </nav>

      {tab === 'policy' && policy && (
        <form
          onSubmit={(event) => void savePolicy(event)}
          className="w-full space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6"
        >
          <h2 className="text-lg font-bold text-slate-900">Quy tắc kiểm tra tự động</h2>
          <label className="flex items-center gap-3 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={policy.no_show_enabled}
              onChange={(e) =>
                setPolicyDraft({ ...policy, no_show_enabled: e.target.checked })
              }
              className="h-4 w-4 rounded accent-emerald-600"
            />
            Kiểm tra nhân viên chưa di chuyển khi quá giờ bắt đầu
          </label>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            <label className="space-y-2 text-sm font-medium text-slate-700">
              <span>Số phút được trễ (0 = đúng giờ bắt đầu)</span>
              <input
                className={input}
                type="number"
                min="0"
                max="120"
                required
                value={policy.grace_minutes}
                onChange={(e) =>
                  setPolicyDraft({ ...policy, grace_minutes: Number(e.target.value) })
                }
              />
            </label>
            <label className="space-y-2 text-sm font-medium text-slate-700">
              <span>Tiền phạt từ lần vi phạm thứ 3 (VND)</span>
              <input
                className={input}
                type="number"
                min="0"
                max="1000000000"
                required
                value={policy.penalty_amount}
                onChange={(e) =>
                  setPolicyDraft({ ...policy, penalty_amount: Number(e.target.value) })
                }
              />
            </label>
            <label className="space-y-2 text-sm font-medium text-slate-700">
              <span>Thưởng mỗi ca hoàn thành và quyết toán (VND)</span>
              <input
                className={input}
                type="number"
                min="0"
                max="1000000000"
                required
                value={policy.completion_bonus}
                onChange={(e) =>
                  setPolicyDraft({
                    ...policy,
                    completion_bonus: Number(e.target.value),
                  })
                }
              />
            </label>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-500">
              Hai lần đầu cùng mã vi phạm chỉ cảnh báo; từ lần 3 trừ mức đã thiết lập cho mỗi lần tiếp theo. Mức 0 chỉ ghi cảnh báo hoặc tắt thưởng. Số dư không đủ: giữ lệnh chờ, tự kiểm tra lại khi ví đủ tiền. Không tạo số dư âm.
            </p>
            <p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-500">
              Đơn quên chưa bắt đầu được hủy, hoàn tiền đã thanh toán về ví khách qua luồng đối soát, cấp riêng voucher 5% dùng một lần trong 30 ngày. Chỉ phạt nhân viên chưa di chuyển, không phạt các đồng nghiệp đã di chuyển. Áp dụng với ca có giờ bắt đầu từ{' '}
              {dateTime(policy.effective_from)}; không truy phạt ca cũ.
            </p>
          </div>
          <button
            disabled={busy || resource.loading}
            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-40"
          >
            {busy ? 'Đang lưu…' : 'Lưu thiết lập'}
          </button>
        </form>
      )}

      {tab === 'policy' && resource.data.policyAudits.length > 0 && (
        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="font-bold text-slate-900">Lịch sử thay đổi thiết lập</h2>
          {resource.data.policyAudits.map((a) => (
            <details
              key={a.id}
              className="rounded-lg border border-slate-200 p-3 text-sm"
            >
              <summary className="cursor-pointer font-medium text-slate-800">
                {dateTime(a.created_at)} · Admin #{a.actor_id}
              </summary>
              <p className="mt-3 break-words text-xs text-slate-500">
                Trước: {a.before_value}
              </p>
              <p className="mt-2 break-words text-xs text-slate-700">
                Sau: {a.after_value}
              </p>
            </details>
          ))}
        </section>
      )}

      {tab === 'history' && resource.data.remediations.length > 0 && (
        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="font-bold text-slate-900">
            Đối soát đơn quên / chưa di chuyển
          </h2>
          {resource.data.remediations.map((r) => (
            <article
              key={r.id}
              className="grid gap-2 border-t border-slate-100 pt-3 text-sm sm:grid-cols-2"
            >
              <div>
                <p className="font-semibold text-slate-900">
                  {r.booking_code} · {name(r.staff_id)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {dateTime(r.occurred_at)}
                </p>
              </div>
              <div className="space-y-1 text-slate-700">
                <p>
                  Vi phạm: {r.finance_synced ? 'Đã lưu lệnh' : 'Đang chờ Finance'}
                </p>
                <p>
                  Hoàn tiền:{' '}
                  {r.refund_synced
                    ? money(r.refund_amount) + ' đã đối soát'
                    : 'Đang xử lý / thử lại'}
                </p>
                <p>
                  Voucher 5%: {r.voucher_synced ? r.voucher_code : 'Đang cấp / thử lại'}
                </p>
                {r.last_error && (
                  <p className="break-words text-xs text-red-700">
                    Cần theo dõi: {r.last_error}
                  </p>
                )}
              </div>
            </article>
          ))}
        </section>
      )}

      {tab === 'history' && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex flex-wrap gap-3 border-b border-slate-200 bg-slate-50/70 p-4">
            <input
              aria-label="Tìm lịch sử thưởng phạt"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setPage(1)
              }}
              placeholder="Tìm nhân viên, mã đơn, lý do…"
              className={input + ' max-w-sm'}
            />
            <select
              aria-label="Trạng thái lệnh"
              className={input + ' max-w-xs'}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value)
                setPage(1)
              }}
            >
              <option value="">Tất cả trạng thái</option>
              {Object.entries(statuses).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          {resource.loading ? (
            <div role="status" aria-label="Đang tải dữ liệu từ hệ thống…">
              <span className="sr-only">Đang tải dữ liệu từ hệ thống…</span>
              <TableSkeleton rows={6} columns={7} />
            </div>
          ) : (
            <>
              {paginatedRows.length > 0 && (
                <div className="max-w-full overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        {[
                          'Nhân viên',
                          'Loại lệnh / vi phạm',
                          'Số tiền',
                          'Lý do',
                          'Trạng thái',
                          'Thời gian',
                          '',
                        ].map((label, i) => (
                          <th key={i} className="px-5 py-3.5">
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginatedRows.map((a) => (
                        <tr key={a.id} className="hover:bg-slate-50/80">
                          <td className="px-5 py-4 font-semibold text-slate-900">
                            {name(a.staff_id)}
                            <p className="mt-1 text-xs font-normal text-slate-400">
                              Nhân viên #{a.staff_id} ·{' '}
                              {a.source === 'ADMIN' ? 'Admin' : 'Tự động'}
                            </p>
                          </td>
                          <td className="px-5 py-4 text-slate-700">
                            {kinds[a.kind]}
                            <p className="mt-1 text-xs text-slate-400">
                              {a.violation_code}
                              {a.violation_number ? ` · Lần ${a.violation_number}` : ''}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-900">
                            {a.status === 'WARNING'
                              ? 'Cảnh báo'
                              : `${a.kind === 'REWARD' ? '+' : '−'}${money(a.amount)}`}
                          </td>
                          <td className="max-w-xs break-words px-5 py-4 text-slate-700">
                            {a.reason}
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                a.status === 'APPLIED'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-orange-50 text-orange-700'
                              }`}
                            >
                              {statuses[a.status]}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-xs text-slate-500">
                            {dateTime(a.created_at)}
                          </td>
                          <td className="px-5 py-4 text-right">
                            <button
                              type="button"
                              onClick={() => setSelected(a)}
                              className="font-semibold text-emerald-700 hover:text-emerald-900"
                            >
                              Đối chiếu
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {!rows.length && (
                <p className="p-10 text-center text-sm text-slate-500">
                  Chưa có lệnh phù hợp.
                </p>
              )}

              <AdminPagination
                page={currentPage}
                totalPages={totalPages}
                totalItems={rows.length}
                pageSize={PAGE_SIZE}
                onPageChange={setPage}
              />
            </>
          )}
        </section>
      )}

      {form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={(event) => void submit(event)}
            className="max-h-[90dvh] w-full max-w-xl space-y-5 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex justify-between">
              <h2 className="text-xl font-bold">Tạo lệnh thưởng / phạt</h2>
              <button
                disabled={busy}
                type="button"
                onClick={() => setForm(false)}
              >
                Đóng ✕
              </button>
            </div>
            {error && (
              <p role="alert" className="text-sm text-red-700">
                {error}
              </p>
            )}
            <label className="block space-y-2 text-sm">
              <span>Nhân viên</span>
              <select
                required
                className={input}
                value={employee}
                onChange={(e) => setEmployee(e.target.value)}
              >
                <option value="">Chọn nhân viên</option>
                {resource.data.staff.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.fullName} · {person.phone} · #{person.id}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-2 text-sm">
              <span>Loại lệnh</span>
              <select
                className={input}
                value={kind}
                onChange={(e) => setKind(e.target.value)}
              >
                {Object.entries(kinds).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {kind !== 'REWARD' && (
              <label className="block space-y-2 text-sm">
                <span>Mã nhóm vi phạm (đếm lần theo mã này)</span>
                <select
                  className={input}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                >
                  <option value="FORGOTTEN_JOB">Quên đơn / chưa di chuyển</option>
                  <option value="SERVICE_QUALITY">Chất lượng dịch vụ</option>
                  <option value="CONDUCT">Thái độ / quy trình</option>
                  <option value="OTHER">Vi phạm khác</option>
                </select>
              </label>
            )}
            {kind !== 'WARNING' && (
              <label className="block space-y-2 text-sm">
                <span>Số tiền (VND)</span>
                <input
                  required
                  className={input}
                  type="number"
                  min="1"
                  max="1000000000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
            )}
            <label className="block space-y-2 text-sm">
              <span>Lý do / căn cứ</span>
              <textarea
                required
                maxLength={2000}
                rows={4}
                className={input}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            <p className="text-xs leading-5 text-slate-500">
              Lệnh trực tiếp sẽ ghi sổ ví ngay khi đủ điều kiện. Cảnh báo trước chỉ trừ từ lần 3. Mọi lệnh lưu người lập và mã giao dịch để đối chiếu.
            </p>
            <button
              disabled={busy}
              className="w-full rounded-lg bg-emerald-700 py-3 font-semibold text-white disabled:opacity-40"
            >
              {busy ? 'Đang ghi nhận…' : 'Xác nhận tạo lệnh'}
            </button>
          </form>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Đối chiếu lệnh"
            className="max-h-[90dvh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-white p-6"
          >
            <header className="flex justify-between">
              <h2 className="text-xl font-bold">Đối chiếu lệnh #{selected.id}</h2>
              <button onClick={() => setSelected(null)}>Đóng ✕</button>
            </header>
            <dl className="grid gap-4 sm:grid-cols-2">
              {Object.entries({
                'Nhân viên': name(selected.staff_id),
                'Loại': kinds[selected.kind],
                'Mã vi phạm': selected.violation_code,
                'Lần vi phạm': selected.violation_number || '—',
                'Trạng thái': statuses[selected.status],
                'Mức tiền của lệnh': money(selected.amount),
                'Đơn liên quan': selected.booking_id || '—',
                'Giao dịch ví': selected.ledger_id || 'Chưa phát sinh',
                'Người lập': selected.created_by
                  ? `Admin #${selected.created_by}`
                  : 'Hệ thống',
                'Ngày ghi sổ': selected.applied_at
                  ? dateTime(selected.applied_at)
                  : 'Chưa ghi sổ',
              }).map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-slate-500">{label}</dt>
                  <dd className="mt-1 text-sm font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="whitespace-pre-wrap text-sm">{selected.reason}</p>
            {selected.evidence && (
              <pre className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-4 text-xs">
                {selected.evidence}
              </pre>
            )}
          </section>
        </div>
      )}
    </div>
  )
}

