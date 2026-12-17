import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, NavLink, useLocation, useNavigate, useParams } from 'react-router-dom'
import QRCode from 'qrcode'
import { customerRequest, postCustomer } from '../../api/customer'
import { loginAccount, logoutAccount, readSession } from '../../api/identity'

const button = 'rounded-lg bg-emerald-700 px-4 py-2.5 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50'
const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900'
const card = 'space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6'
const link = 'font-semibold text-emerald-800 hover:underline'
const MIN_REPLY_MS = 2000
const money = (value: number) => value.toLocaleString('vi-VN', { style: 'currency', currency: 'VND' })
const localTime = (value: string) => new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Vui lòng thử lại.'
const paymentOptions = [
  { id: 'CASH', name: 'Tiền mặt' },
  { id: 'WALLET', name: 'Ví của tôi' },
  { id: 'BANK_TRANSFER_QR', name: 'Chuyển khoản QR' },
]
const statusLabels: Record<string, string> = {
  AWAITING_PAYMENT: 'Chờ thanh toán', MATCHING: 'Đang tìm nhân viên', STAFF_ASSIGNED: 'Chờ nhân viên phản hồi',
  CONFIRMED: 'Đã xác nhận', PENDING: 'Đang chờ', IN_PROGRESS: 'Đang thực hiện', COMPLETED: 'Đã hoàn thành',
  CANCELLED: 'Đã hủy', NO_STAFF_FOUND: 'Chưa tìm thấy nhân viên', REFUNDING: 'Đang hoàn tiền', REFUNDED: 'Đã hoàn tiền',
}

type Booking = {
  id: number; addressId: number; bookingCode: string; startsAt: string; status: string; totalAmount: number
  paymentMethod: string; promotionCode?: string; notes?: string
  service: { name?: string; serviceName?: string; packageName?: string; quantity?: number }
  address: { fullAddress?: string; detailAddress?: string }
  addOns: { addOnId: number; addOnName: string }[]
}
type Address = { id: number; title?: string; fullAddress?: string; detailAddress?: string; ward?: string; city?: string }
type Message = {
  id: number; content: string; role: 'USER' | 'ASSISTANT'
  suggestions?: { type: string; referenceId: string; title: string; subtitle?: string }[]
}
const serviceName = (order: Booking) => order.service.name || order.service.serviceName || 'Dịch vụ'
const addressName = (address: Address) => address.fullAddress || [address.detailAddress, address.ward, address.city].filter(Boolean).join(', ')

function CustomerLogin() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try { await loginAccount(String(fields.get('identifier')).trim(), String(fields.get('password')), 'CUSTOMER') }
    catch (cause) { setError(errorText(cause)) }
    finally { setBusy(false) }
  }
  return <form className={`${card} mx-auto max-w-md`} onSubmit={submit}>
    <h1 className="text-2xl font-bold">Đăng nhập khách hàng</h1>
    <p className="text-slate-600">Dùng tài khoản CleanMaster của bạn để hỏi trợ lý và quản lý đơn hàng.</p>
    <label className="block space-y-1">Email hoặc số điện thoại<input className={input} name="identifier" autoComplete="username" required /></label>
    <label className="block space-y-1">
      Mật khẩu
      <div className="relative">
        <input className={`${input} pr-10`} name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required />
        <button
          type="button"
          aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          onClick={() => setShowPassword(prev => !prev)}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
        >
          {showPassword ? (
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A10.5 10.5 0 0 1 12 5c6 0 10 7 10 7a18 18 0 0 1-3.2 4.2M6.2 6.2C3.6 8.1 2 12 2 12s4 7 10 7a10.6 10.6 0 0 0 4.8-1.1" />
            </svg>
          ) : (
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
      </div>
    </label>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <button className={button} disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
  </form>
}

function CustomerAssistant() {
  const navigate = useNavigate()
  const [messages, setMessages] = useState<Message[]>([])
  const [content, setContent] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [sendingText, setSendingText] = useState('')
  const busy = !!sendingText
  const [attempt, setAttempt] = useState(0)
  const conversation = useRef<number | undefined>(undefined)
  const pending = useRef<{ content: string; key: string } | undefined>(undefined)
  const end = useRef<HTMLDivElement>(null)
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    const load = async () => {
      const options = { signal: controller.signal }
      const list = await customerRequest<{ id: number }[]>('ai-assistant', '/conversations', options)
      if (controller.signal.aborted) return
      conversation.current = list[0]?.id
      if (conversation.current) {
        const history = await customerRequest<Message[]>('ai-assistant', `/conversations/${conversation.current}/messages`, options)
        if (!controller.signal.aborted) setMessages(history)
      }
      if (!controller.signal.aborted) setLoading(false)
    }
    void load().catch(cause => { if (!controller.signal.aborted) setError(errorText(cause)) })
    return () => controller.abort()
  }, [attempt])
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }) }, [messages, sendingText])
  const send = async (input: string) => {
    const text = input.trim()
    if (!text || busy || loading) return
    const revealAt = performance.now() + MIN_REPLY_MS
    setSendingText(text)
    setError('')
    try {
      if (!conversation.current) conversation.current = (await postCustomer<{ id: number }>('ai-assistant', '/conversations')).id
      if (pending.current?.content !== text) pending.current = { content: text, key: crypto.randomUUID() }
      const result = await postCustomer<{ messages: Message[]; paymentBookingId?: string }>('ai-assistant', `/conversations/${conversation.current}/messages`,
        { content: text, clientKey: pending.current.key })
      const remaining = revealAt - performance.now()
      if (remaining > 0) await new Promise<void>(resolve => setTimeout(resolve, remaining))
      if (!mounted.current) return
      setMessages(previous => [...previous, ...result.messages.filter(message => !previous.some(item => item.id === message.id))])
      pending.current = undefined
      setContent('')
      if (result.paymentBookingId && /^\d+$/.test(result.paymentBookingId)) navigate(`/account/orders/${result.paymentBookingId}/payment`)
    } catch (cause) { setError(errorText(cause)) }
    finally { setSendingText('') }
  }
  return <section className={card}>
    <h1 className="text-2xl font-bold">Trợ lý AI</h1>
    {loading && <p role="status">Đang tải hội thoại…</p>}
    <div aria-live="polite" className="max-h-[60vh] space-y-3 overflow-y-auto">
      {messages.map(message => <article key={message.id} className={`w-fit max-w-[95%] rounded-xl px-4 py-3 ${message.role === 'USER' ? 'ml-auto bg-emerald-100' : 'bg-slate-100'}`}>
        <p className="whitespace-pre-wrap break-words">{message.content.replace(/\*\*([^*]+)\*\*/g, '$1')}</p>
        {message.suggestions?.filter(item => /^\d+$/.test(item.referenceId)).map(item => {
          const actionClass = 'mt-2 block rounded-lg border border-emerald-200 bg-white px-3 py-2 font-semibold text-emerald-900'
          if (item.type === 'REBOOK') return <button type="button" disabled={busy} key={item.referenceId}
            className={actionClass} onClick={() => void send('Đặt lại đơn #' + item.referenceId)}>{item.title}</button>
          if (item.type === 'PAY_BOOKING' || item.type === 'VIEW_BOOKING') return <Link key={item.referenceId} className={actionClass}
            to={item.type === 'PAY_BOOKING' ? `/account/orders/${item.referenceId}/payment` : '/account/orders'}>{item.title}</Link>
          return null
        })}
      </article>)}
      {sendingText && <>
        <p className="ml-auto w-fit max-w-[95%] whitespace-pre-wrap break-words rounded-xl bg-emerald-100 px-4 py-3">{sendingText}</p>
        <p role="status" className="flex w-fit items-center gap-2 rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-500 motion-safe:animate-pulse" />
          CleanMaster AI đang trả lời…
        </p>
      </>}
      <div ref={end} />
    </div>
    {!loading && <div className="flex flex-wrap gap-2">
      {['Đặt lại dịch vụ gần nhất đã hoàn thành', 'Tôi đã đặt những dịch vụ nào?', 'Ví của tôi còn bao nhiêu?'].map(prompt =>
        <button key={prompt} type="button" className="rounded-full border border-emerald-200 px-3 py-1.5 text-sm text-emerald-900"
          disabled={busy} onClick={() => setContent(prompt)}>{prompt}</button>)}
    </div>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {loading && error && <button className={button} onClick={() => { setError(''); setAttempt(value => value + 1) }}>Tải lại</button>}
    <form onSubmit={event => { event.preventDefault(); void send(content) }} className="flex gap-2">
      <input value={content} className={input} aria-label="Câu hỏi của bạn" placeholder="Hỏi về tài khoản hoặc đơn hàng…"
        maxLength={4000} onChange={event => setContent(event.target.value)} disabled={loading || busy} />
      <button className={button} disabled={loading || busy || !content.trim()}>{busy ? 'Đang tra cứu…' : 'Gửi'}</button>
    </form>
  </section>
}

type Quote = { totalAmount: number; durationMinutes: number }
type RebookInput = { addressId: number; startsAt: string; paymentMethod: string; usePreviousPromotion: boolean }

function RebookForm({ order, addresses }: { order: Booking; addresses: Address[] }) {
  const navigate = useNavigate()
  const [address, setAddress] = useState(() => addresses.some(item => item.id === order.addressId) ? String(order.addressId) : '')
  const [localStart, setLocalStart] = useState('')
  const [method, setMethod] = useState(() => paymentOptions.some(item => item.id === order.paymentMethod) ? order.paymentMethod : '')
  const [promotion, setPromotion] = useState(false)
  const [preview, setPreview] = useState<{ selection: RebookInput; quote: Quote; key: string }>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const path = `/bookings/${order.id}/rebook`
  const selected = addresses.find(item => String(item.id) === address)
  const [minimum] = useState(() => {
    const halfHour = 30 * 60 * 1000
    return new Date(Math.ceil((Date.now() + 9 * 3600000) / halfHour) * halfHour).toISOString().slice(0, 16)
  })
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy || !selected || !localStart || !method) return
    setBusy(true)
    setError('')
    try {
      if (!preview) {
        const selection = { addressId: selected.id, startsAt: `${localStart}:00+07:00`, paymentMethod: method, usePreviousPromotion: promotion }
        const quote = await postCustomer<Quote>('booking', path + '-preview', selection)
        setPreview({ selection, quote, key: crypto.randomUUID() })
      } else {
        const saved = await postCustomer<Booking>('booking', path, { ...preview.selection, expectedTotalAmount: preview.quote.totalAmount,
          expectedDurationMinutes: preview.quote.durationMinutes, requestKey: preview.key })
        navigate('/account/orders', { replace: true, state: { createdId: saved.id } })
      }
    } catch (cause) { setError(errorText(cause)) }
    finally { setBusy(false) }
  }
  return <form className="space-y-4" onSubmit={submit}>
    <div className="space-y-1 text-slate-700">
      <p className="font-semibold">{serviceName(order)} · {order.bookingCode}</p>
      {order.service.packageName && <p>{order.service.packageName} × {order.service.quantity ?? 1}</p>}
      {order.addOns.length > 0 && <p>{order.addOns.map(item => item.addOnName).join(', ')}</p>}
      {order.notes && <p>{order.notes}</p>}
    </div>
    <fieldset disabled={busy || !!preview} className="grid gap-4 sm:grid-cols-2">
      <label className="block space-y-1">Ngày giờ mới (giờ Việt Nam)
        <input className={input} value={localStart} type="datetime-local" min={minimum} step={1800} required onChange={event => setLocalStart(event.target.value)} />
      </label>
      <label className="block space-y-1">Địa chỉ thực hiện
        <select className={input} required value={address} onChange={event => setAddress(event.target.value)}>
          <option value="">Chọn địa chỉ đã lưu</option>
          {addresses.map(item => <option key={item.id} value={item.id}>{addressName(item)}</option>)}
        </select>
      </label>
      <label className="block space-y-1">Thanh toán
        <select className={input} required value={method} onChange={event => setMethod(event.target.value)}>
          <option value="">Chọn phương thức</option>
          {paymentOptions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      {order.promotionCode && <label className="self-end py-2.5"><input type="checkbox" checked={promotion}
        onChange={event => setPromotion(event.target.checked)} /> Dùng lại mã {order.promotionCode}</label>}
    </fieldset>
    {addresses.length === 0 && <p role="alert">Tài khoản chưa có địa chỉ. Bạn có thể thêm địa chỉ trong ứng dụng CleanMaster.</p>}
    {preview && selected && <div className="rounded-lg bg-emerald-50 p-4" aria-live="polite">
      <p className="font-bold">{money(preview.quote.totalAmount)} · {preview.quote.durationMinutes} phút</p>
      <p>{localTime(preview.selection.startsAt)} · {addressName(selected)}</p>
      <p>Hệ thống sẽ tìm nhân viên phù hợp.</p>
    </div>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <div className="flex flex-wrap gap-3">
      <button className={button} disabled={busy || !selected || !localStart || !method}>{busy ? 'Đang xử lý…' : preview ? 'Xác nhận địa chỉ và đặt lại' : 'Xem giá và xác nhận địa chỉ'}</button>
      {preview && <button className={link} type="button" disabled={busy} onClick={() => { setPreview(undefined); setError('') }}>Sửa thông tin hoặc cập nhật giá</button>}
    </div>
  </form>
}

function CustomerRebook() {
  const { sourceId } = useParams()
  const [data, setData] = useState<{ order: Booking; addresses: Address[] }>()
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    const options = { signal: controller.signal }
    if (!sourceId || !/^\d+$/.test(sourceId)) return
    void Promise.all([
      customerRequest<Booking>('booking', `/bookings/${sourceId}`, options),
      customerRequest<Address[]>('identity', '/customer/addresses', options),
    ]).then(([order, addresses]) => {
      if (controller.signal.aborted) return
      if (order.status !== 'COMPLETED') setError('Chỉ có thể đặt lại từ đơn đã hoàn thành.')
      else setData({ order, addresses })
    }).catch(cause => { if (!controller.signal.aborted) setError(errorText(cause)) })
    return () => controller.abort()
  }, [sourceId])
  return <section className={card}>
    <h1 className="text-2xl font-bold">Đặt lại nhanh</h1>
    {error ? <p role="alert" className="text-red-700">{error}</p>
      : data ? <RebookForm order={data.order} addresses={data.addresses} /> : <p role="status">Đang đọc thông tin đơn cũ…</p>}
  </section>
}

function CustomerOrders() {
  const { state } = useLocation()
  const [orders, setOrders] = useState<Booking[]>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    void customerRequest<Booking[]>('booking', '/bookings', { signal: controller.signal })
      .then(rows => { if (!controller.signal.aborted) setOrders(rows) })
      .catch(cause => { if (!controller.signal.aborted) setError(errorText(cause)) })
    return () => controller.abort()
  }, [attempt])
  const created = orders?.find(item => item.id === state?.createdId)
  return <section className={card}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">Quản lý đơn hàng</h1>
      <button className={link} onClick={() => { setError(''); setAttempt(value => value + 1) }}>Cập nhật</button>
    </div>
    {created && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-emerald-900">Đã tạo đơn {created.bookingCode}. {statusLabels[created.status] || created.status}.</p>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {!orders && !error && <p role="status">Đang tải đơn hàng…</p>}
    {orders?.length === 0 && <p>Bạn chưa có đơn hàng.</p>}
    <ul className="grid gap-3">
      {orders?.map(order => <li key={order.id} className="space-y-1 rounded-lg border border-slate-200 p-4">
        <h2 className="font-bold">{serviceName(order)} · {order.bookingCode}</h2>
        <p>{statusLabels[order.status] || order.status} · {localTime(order.startsAt)} · {money(order.totalAmount)}</p>
        <p className="text-slate-600">{order.address.fullAddress || order.address.detailAddress}</p>
        {order.status === 'COMPLETED' && <Link className={link} to={`/account/rebook/${order.id}`}>Đặt lại</Link>}
        {order.status === 'AWAITING_PAYMENT' && <OrderPayment order={order} onRefresh={() => setAttempt(value => value + 1)} />}
      </li>)}
    </ul>
  </section>
}

type PaymentIntent = { checkoutUrl?: string; qrCode?: string; accountName?: string; accountNumber?: string; description?: string; amount?: number }

function OrderPayment({ order, onRefresh, prepareQr = false }: { order: Booking; onRefresh: () => void; prepareQr?: boolean }) {
  const [topup, setTopup] = useState<PaymentIntent>()
  const [qr, setQr] = useState<{ content: string; image: string }>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const wallet = order.paymentMethod === 'WALLET'
  const path = `/customer/bookings/${order.id}`
  useEffect(() => {
    if (!prepareQr || order.paymentMethod !== 'BANK_TRANSFER_QR') return
    const controller = new AbortController()
    const load = async () => {
      const options = { signal: controller.signal }
      const existing = await customerRequest<{ topup?: PaymentIntent }>('finance', path + '/qr', options)
      if (controller.signal.aborted) return
      const result = existing.topup?.qrCode ? existing : await customerRequest<{ topup?: PaymentIntent }>(
        'finance', path + '/pay?method=BANK_TRANSFER_QR', { ...options, method: 'POST' })
      if (!controller.signal.aborted) setTopup(result.topup)
    }
    void load().catch(cause => { if (!controller.signal.aborted) setError(errorText(cause)) })
    return () => controller.abort()
  }, [order.paymentMethod, path, prepareQr])
  const qrContent = topup?.qrCode
  useEffect(() => {
    if (!qrContent) return
    let active = true
    void QRCode.toDataURL(qrContent, { width: 240, margin: 2 }).then(image => {
      if (active) setQr({ content: qrContent, image })
    }).catch(() => {})
    return () => { active = false }
  }, [qrContent])
  const pay = async () => {
    setBusy(true)
    setError('')
    try {
      const result = await postCustomer<{ topup?: PaymentIntent }>('finance',
        `${path}/pay?method=${wallet ? 'WALLET' : 'BANK_TRANSFER_QR'}`)
      setTopup(result.topup)
      onRefresh()
    } catch (cause) { setError(errorText(cause)) }
    finally { setBusy(false) }
  }
  return <div className="space-y-1 pt-1">
    {qr && qr.content === qrContent && <img className="rounded-lg border border-slate-200" height={240} width={240} src={qr.image}
      alt="Mã QR thanh toán đơn dịch vụ" />}
    <button className={link} disabled={busy} onClick={() => void pay()}>
      {busy ? 'Đang kiểm tra…' : wallet ? 'Thanh toán bằng ví' : topup ? 'Kiểm tra thanh toán' : 'Lấy thông tin chuyển khoản'}
    </button>
    {topup && <p>{[topup.accountName, topup.accountNumber, topup.description].filter(Boolean).join(' · ')} {topup.amount != null && money(topup.amount)}</p>}
    {topup?.checkoutUrl?.startsWith('https://') && <a className={link} href={topup.checkoutUrl} target="_blank" rel="noreferrer">Mở trang thanh toán</a>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
  </div>
}

function CustomerPayment({ bookingId }: { bookingId?: string }) {
  const [order, setOrder] = useState<Booking>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!bookingId || !/^\d+$/.test(bookingId)) return
    const controller = new AbortController()
    void customerRequest<Booking>('booking', `/bookings/${bookingId}`, { signal: controller.signal })
      .then(value => { if (!controller.signal.aborted) setOrder(value) })
      .catch(cause => { if (!controller.signal.aborted) setError(errorText(cause)) })
    return () => controller.abort()
  }, [bookingId, attempt])
  const checkingQr = order?.status === 'AWAITING_PAYMENT' && order.paymentMethod === 'BANK_TRANSFER_QR'
  useEffect(() => {
    if (!checkingQr) return
    const timer = window.setInterval(() => setAttempt(value => value + 1), 5000)
    return () => window.clearInterval(timer)
  }, [checkingQr])
  return <section className={card}>
    <h1 className="text-2xl font-bold">Thanh toán dịch vụ</h1>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {!order && !error && <p role="status">Đang tải đơn hàng…</p>}
    {order && <>
      <h2 className="font-bold">{serviceName(order)} · {order.bookingCode}</h2>
      <p>{localTime(order.startsAt)} · {money(order.totalAmount)}</p>
      <p role="status">{statusLabels[order.status] || order.status}</p>
      {order.status === 'AWAITING_PAYMENT' && <OrderPayment order={order} prepareQr onRefresh={() => setAttempt(value => value + 1)} />}
    </>}
    <div className="flex gap-4"><Link className={link} to="/account">Về khung chat</Link>
      <Link className={link} to="/account/orders">Xem đơn hàng</Link></div>
  </section>
}

export default function CustomerAccount({ screen }: { screen: 'assistant' | 'orders' | 'rebook' | 'payment' }) {
  const [session, setSession] = useState(() => readSession('CUSTOMER'))
  const { sourceId, bookingId } = useParams()
  useEffect(() => {
    const sync = () => setSession(readSession('CUSTOMER'))
    window.addEventListener('identity-session', sync)
    return () => window.removeEventListener('identity-session', sync)
  }, [])
  return <main className="mx-auto min-h-[65vh] max-w-4xl space-y-4 px-4 py-8 text-slate-900">
    {!session ? <CustomerLogin /> : <>
      <nav aria-label="Tài khoản khách hàng" className="flex flex-wrap items-center gap-4">
        <NavLink className={link} end to="/account">Trợ lý AI</NavLink>
        <NavLink className={link} to="/account/orders">Đơn hàng</NavLink>
        <button className="ml-auto text-sm text-slate-600 underline" onClick={() => void logoutAccount('CUSTOMER').catch(() => {})}>Đăng xuất</button>
      </nav>
      <div key={session.accessToken}>
        {screen === 'assistant' ? <CustomerAssistant /> : screen === 'orders' ? <CustomerOrders />
          : screen === 'payment' ? <CustomerPayment key={bookingId} bookingId={bookingId} /> : <CustomerRebook key={sourceId} />}
      </div>
    </>}
  </main>
}
