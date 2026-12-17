import { useEffect, useRef, useState } from 'react'

type Options = {
  minimum: number; maximum: number; lookupAvailable: boolean;
  automatic?: boolean; requiresAdminApproval?: boolean; message?: string;
  banks: { bin: string; shortName: string; name: string }[];
}
type Proof = { id: number; accountHolder: string }
type Withdrawal = {
  id: number; amount: number; status: string; accountHolder: string; accountLast4: string;
  automaticRequested?: boolean; payoutStatus?: string; payoutMessage?: string; rejectionReason?: string;
}
type Api = <T>(path: string, method?: string, body?: unknown) => Promise<T>
const path = '/customer/me/withdrawals'
const money = (amount: number) => amount.toLocaleString('vi-VN') + 'đ'
const input = 'w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900'
const button = 'rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50'
const statuses: Record<string, string> = {
  PENDING: 'Chờ duyệt', APPROVED: 'Chờ chuyển tiền', PROCESSING: 'Đang đối soát', PAID: 'Đã chuyển tiền',
  CANCELLED: 'Đã hủy', REJECTED: 'Đã từ chối', FAILED: 'Chuyển tiền thất bại',
}

export default function CustomerWithdrawal({ api, available, onChange }: {
  api: Api; available: number; onChange: () => Promise<void>;
}) {
  const [options, setOptions] = useState<Options | null>(null)
  const [items, setItems] = useState<Withdrawal[] | null>(null)
  const [bank, setBank] = useState('')
  const [account, setAccount] = useState('')
  const [amount, setAmount] = useState('')
  const [proof, setProof] = useState<Proof | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const active = useRef(true)
  const lock = useRef(false)
  const version = useRef(0)
  const request = useRef<{ amount: number; proof: number; key: string } | null>(null)

  useEffect(() => {
    active.current = true
    let stopped = false
    let loading = false
    void api<Options>(path + '/options').then(result => { if (!stopped) setOptions(result) })
      .catch(cause => { if (!stopped) setError(cause.message) })
    const refresh = async () => {
      if (loading || lock.current || document.hidden) return
      loading = true
      const started = version.current
      try {
        const result = await api<Withdrawal[]>(path)
        if (!stopped && started === version.current) setItems(result)
      } catch (cause) {
        if (!stopped && started === version.current) setError(cause instanceof Error ? cause.message : 'Chưa tải được yêu cầu rút.')
      } finally { loading = false }
    }
    void refresh()
    const timer = setInterval(() => void refresh(), 5000)
    return () => { active.current = false; stopped = true; clearInterval(timer) }
  }, [api])

  const run = async (work: () => Promise<void>) => {
    if (lock.current) return
    lock.current = true
    version.current++
    setBusy(true)
    setError('')
    setNotice('')
    try { await work() }
    catch (cause) { if (active.current) setError(cause instanceof Error ? cause.message : 'Chưa xử lý được yêu cầu.') }
    finally { lock.current = false; if (active.current) setBusy(false) }
  }
  const refreshAfterSave = async () => {
    const [result] = await Promise.all([api<Withdrawal[]>(path), onChange()])
    if (active.current) setItems(result)
  }
  const verify = () => run(async () => {
    const found = await api<Proof>(path + '/lookup', 'POST', { bankCode: bank, accountNumber: account })
    if (active.current) setProof(found)
  })
  const submit = () => run(async () => {
    if (!options || !proof) return
    const value = Number(amount)
    if (!Number.isSafeInteger(value) || value < options.minimum || value > options.maximum)
      throw new Error(`Nhập số tiền từ ${money(options.minimum)} đến ${money(options.maximum)}.`)
    if (request.current?.amount !== value || request.current.proof !== proof.id)
      request.current = { amount: value, proof: proof.id, key: crypto.randomUUID() }
    const saved = await api<{ id: number; status?: string; automatic?: boolean }>(path, 'POST', { amount: value, bankProofId: proof.id, requestKey: request.current.key })
    if (!active.current) return
    request.current = null
    setAmount('')
    setProof(null)
    setNotice(saved.automatic || options.automatic
      ? `Đã tạo lệnh rút tự động #${saved.id}. Hệ thống đang kiểm tra và chuyển tiền qua payOS.`
      : `Đã lưu yêu cầu #${saved.id}. Bạn có thể theo dõi trạng thái bên dưới.`)
    await refreshAfterSave()
  })
  const cancel = (id: number) => run(async () => {
    await api(`${path}/${id}/cancel`, 'POST')
    if (!active.current) return
    setNotice(`Đã hủy yêu cầu #${id} và hoàn khoản giữ về ví.`)
    await refreshAfterSave()
  })

  return <section id="wallet-withdrawal" className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
    <div>
      <h3 className="font-bold text-slate-900">Rút tiền về ngân hàng</h3>
      <p className="mt-1 text-xs text-slate-600">
        Số dư khả dụng {money(available)}. {options?.message || 'Yêu cầu rút được kiểm tra và chuyển tiền tự động qua payOS.'}
      </p>
    </div>
    {options && <form className="space-y-3" onSubmit={event => { event.preventDefault(); void submit() }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-xs font-semibold text-slate-700"><span>Ngân hàng nhận</span>
          <select className={input} value={bank} disabled={busy} onChange={event => { setBank(event.target.value); setProof(null) }}>
            <option value="">Chọn ngân hàng</option>
            {options.banks.map(item => <option key={item.bin} value={item.bin}>{item.shortName || item.name}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-xs font-semibold text-slate-700"><span>Số tài khoản nhận</span>
          <input className={input} value={account} inputMode="numeric" maxLength={30} disabled={busy}
            onChange={event => { setAccount(event.target.value.replace(/\D/g, '')); setProof(null) }} />
        </label>
      </div>
      {proof ? <p className="text-sm font-semibold text-emerald-800">Người nhận đã xác minh: {proof.accountHolder}</p>
        : <button type="button" className="text-sm font-semibold text-emerald-800 disabled:opacity-50"
            onClick={() => void verify()} disabled={busy || !options.lookupAvailable || !bank || account.length < 5}>Kiểm tra tên người nhận</button>}
      {!options.lookupAvailable && <p className="text-xs text-slate-600">Kênh xác minh tên người nhận đang không khả dụng.</p>}
      <label className="block space-y-1 text-xs font-semibold text-slate-700"><span>Số tiền cần rút</span>
        <input className={input} value={amount} inputMode="numeric" maxLength={12} disabled={busy}
          placeholder={`Từ ${money(options.minimum)}`} onChange={event => setAmount(event.target.value.replace(/\D/g, ''))} />
      </label>
      <button type="submit" className={button} disabled={busy || !proof || !amount}>{busy ? 'Đang xử lý…' : options.automatic ? 'Rút tiền tự động' : 'Gửi yêu cầu rút tiền'}</button>
    </form>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
    <h4 className="text-sm font-bold text-slate-900">Lịch sử rút tiền</h4>
    {items?.length === 0 && <p className="text-sm text-slate-500">Chưa có yêu cầu rút tiền.</p>}
    {items?.map(item => <div key={item.id} className="space-y-1 border-t border-slate-200 pt-3 text-sm">
      <p className="font-semibold">#{item.id} · {money(item.amount)} · {statuses[item.status] || item.status}</p>
      <p className="text-slate-600">{item.accountHolder} · ••••{item.accountLast4}</p>
      {(item.payoutMessage || item.rejectionReason) && <p className="text-slate-600">{item.payoutMessage || item.rejectionReason}</p>}
      {(item.status === 'PENDING' || (item.status === 'APPROVED' && item.automaticRequested && !item.payoutStatus)) && <button type="button" disabled={busy}
        onClick={() => void cancel(item.id)} className="py-1 font-semibold text-red-700 disabled:opacity-50">Hủy yêu cầu</button>}
    </div>)}
  </section>
}
