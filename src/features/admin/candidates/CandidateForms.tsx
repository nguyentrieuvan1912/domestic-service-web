import AvatarPicker from '../../../components/common/AvatarPicker'
import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type { Candidate } from '../../../data/mockAdminCandidates'

const inputClassName = 'w-full bg-white border border-slate-300 text-slate-900 text-sm rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 block p-2.5 transition-colors'
const labelClassName = 'block mb-2 text-sm font-semibold text-slate-700'
type FormShellProps = {
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>
  onReject?: () => Promise<void>
  children: ReactNode
  submitLabel: string
  rejectLabel?: string
}
function FormShell({ onSubmit, onReject, children, submitLabel, rejectLabel = 'Từ chối hồ sơ' }: FormShellProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <form
      className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4"
      onSubmit={async (event) => {
        event.preventDefault()
        if (busy) return
        setBusy(true)
        setError('')
        try {
          await onSubmit(event)
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : 'Không thể lưu. Vui lòng thử lại.')
        } finally {
          setBusy(false)
        }
      }}
    >
      <fieldset disabled={busy} className="space-y-4">
        {children}
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
          {onReject && (
            <button
              type="button"
              onClick={async () => {
                if (busy) return
                setBusy(true)
                setError('')
                try {
                  await onReject()
                } catch (cause) {
                  setError(cause instanceof Error ? cause.message : 'Không thể từ chối hồ sơ.')
                } finally {
                  setBusy(false)
                }
              }}
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-100 disabled:opacity-50"
            >
              {busy ? 'Đang xử lý...' : rejectLabel}
            </button>
          )}
          <button
            type="submit"
            className="flex-1 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {busy ? 'Đang xử lý...' : submitLabel}
          </button>
        </div>
      </fieldset>
    </form>
  )
}
const sources = ['Website', 'Google Forms', 'Zalo', 'Walk-in'] as const
const genders = ['Nam', 'Nữ', 'Khác'] as const

type NewCandidateFormProps = { services: { id: string | number; name: string }[]; onSave: (candidate: Candidate) => Promise<void>; onCancel: () => void }
export function NewCandidateForm({ services, onSave, onCancel }: NewCandidateFormProps) {
  const [form, setForm] = useState({ fullName: '', phone: '', email: '', cccd: '', dateOfBirth: '', experienceYears: '0', gender: 'Nam', area: '', source: 'Website', note: '' })
  const [selectedServices, setSelectedServices] = useState<string[]>([])
  const update = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }))
  const toggleService = (name: string) => setSelectedServices((current) => current.includes(name) ? current.filter((item) => item !== name) : [...current, name])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); if (busy) return; setBusy(true); setError(''); try { await onSave({ id: `candidate-${Date.now()}`, fullName: form.fullName, phone: form.phone, email: form.email, cccd: form.cccd, birthYear: Number(form.dateOfBirth.slice(0,4)), dateOfBirth: form.dateOfBirth, experienceYears: Number(form.experienceYears), gender: form.gender as Candidate['gender'], area: form.area, source: form.source as Candidate['source'], services: selectedServices, registeredAt: new Date().toLocaleDateString('vi-VN'), status: 'PENDING', subStatus: 'Chờ duyệt', note: form.note }) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thể thêm ứng viên.'); setBusy(false) } }
  return <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}><div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">{error && <p role="alert" className="text-red-600">{error}</p>}<div><label className={labelClassName}>Họ tên</label><input required value={form.fullName} onChange={(event) => update('fullName', event.target.value)} className={inputClassName} placeholder="Nhập họ tên ứng viên" /></div><div className="grid gap-4 sm:grid-cols-2"><div><label className={labelClassName}>Số điện thoại</label><input required type="tel" pattern="(?:0[0-9]{9}|\+84[0-9]{9})" value={form.phone} onChange={(event) => update('phone', event.target.value)} className={inputClassName} placeholder="Nhập số điện thoại" /></div><div><label className={labelClassName}>Email</label><input required type="email" value={form.email} onChange={(event) => update('email', event.target.value)} className={inputClassName} placeholder="Nhập địa chỉ email" /></div><div><label className={labelClassName}>Số CCCD</label><input required pattern="[0-9]{12}" maxLength={12} value={form.cccd} onChange={(event) => update('cccd', event.target.value)} className={inputClassName} placeholder="Nhập số CCCD" /></div><div><label className={labelClassName}>Ngày sinh</label><input required type="date" min="1940-01-01" max={new Date(new Date().getFullYear()-18,new Date().getMonth(),new Date().getDate()).toLocaleDateString('sv-SE')} value={form.dateOfBirth} onChange={event=>update('dateOfBirth',event.target.value)} className={inputClassName}/></div><div><label className={labelClassName}>Số năm kinh nghiệm</label><input type="number" min="0" max="80" step="0.5" value={form.experienceYears} onChange={event=>update('experienceYears',event.target.value)} className={inputClassName}/></div><div><label className={labelClassName}>Giới tính</label><select value={form.gender} onChange={(event) => update('gender', event.target.value)} className={inputClassName}>{genders.map((gender) => <option key={gender}>{gender}</option>)}</select></div><div><label className={labelClassName}>Nguồn ứng viên</label><select value={form.source} onChange={(event) => update('source', event.target.value)} className={inputClassName}>{sources.map((source) => <option key={source}>{source}</option>)}</select></div></div><div><label className={labelClassName}>Khu vực sinh sống</label><input required value={form.area} onChange={(event) => update('area', event.target.value)} className={inputClassName} placeholder="Ví dụ: Quận Bình Thạnh" /></div><div><label className={labelClassName}>Dịch vụ mong muốn đăng ký</label><div className="space-y-2 rounded-lg border border-slate-300 bg-white p-3">{services.map((service) => <label key={service.id} className="flex items-center gap-3 rounded-md px-2 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><input type="checkbox" checked={selectedServices.includes(service.name)} onChange={() => toggleService(service.name)} className="h-4 w-4 accent-emerald-600" />{service.name}</label>)}</div></div><div><label className={labelClassName}>Ghi chú</label><textarea rows={3} value={form.note} onChange={(event) => update('note', event.target.value)} className={`${inputClassName} resize-none`} placeholder="Nhập ghi chú ban đầu" /></div></div><footer className="flex justify-end gap-3 border-t border-slate-200 bg-white px-6 py-4"><button type="button" onClick={onCancel} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600">Hủy bỏ</button><button type="submit" disabled={busy || selectedServices.length === 0} className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">Lưu ứng viên</button></footer></form>
}

type PendingFormProps = {
  candidate: Candidate
  onSave: (changes: Partial<Candidate>) => Promise<void>
  onReject?: (note?: string) => Promise<void>
}
export function PendingForm({ candidate, onSave, onReject }: PendingFormProps) {
  const [reviewNote, setReviewNote] = useState(candidate.note || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const handleAction = async (action: 'APPROVE' | 'INTERVIEW' | 'REJECT') => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (action === 'REJECT') {
        if (onReject) {
          await onReject(reviewNote)
        } else {
          await onSave({
            status: 'REJECTED' as Candidate['status'],
            subStatus: 'Đã từ chối',
            note: reviewNote,
          })
        }
      } else if (action === 'APPROVE') {
        await onSave({
          status: 'ONBOARDING',
          subStatus: 'Đã duyệt hồ sơ',
          note: reviewNote,
        })
      } else {
        await onSave({
          status: 'ONBOARDING',
          subStatus: 'Hẹn phỏng vấn',
          note: reviewNote ? `${reviewNote} (Đã lên lịch phỏng vấn)` : 'Đã lên lịch phỏng vấn',
        })
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể cập nhật trạng thái ứng viên.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="space-y-3 text-sm">
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Họ tên</span>
          <strong className="text-slate-900">{candidate.fullName}</strong>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Số điện thoại</span>
          <strong className="text-slate-900">{candidate.phone}</strong>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Email</span>
          <strong className="text-slate-900">{candidate.email}</strong>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Khu vực</span>
          <strong className="text-slate-900">{candidate.area}</strong>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Nguồn</span>
          <strong className="text-slate-900">{candidate.source}</strong>
        </div>
        <div>
          <span className="text-slate-500">Dịch vụ đăng ký:</span>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {candidate.services.map((srv, idx) => (
              <span key={idx} className="rounded-md bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                {srv}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div>
        <label className={labelClassName}>Ghi chú xét duyệt / Phỏng vấn</label>
        <textarea
          rows={3}
          value={reviewNote}
          onChange={(e) => setReviewNote(e.target.value)}
          disabled={busy}
          className={`${inputClassName} resize-none`}
          placeholder="Nhập ghi chú hoặc thời gian hẹn phỏng vấn..."
        />
      </div>

      {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}

      <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row">
        <button
          type="button"
          disabled={busy}
          onClick={() => handleAction('REJECT')}
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-100 disabled:opacity-50"
        >
          {busy ? 'Đang xử lý...' : 'Từ chối hồ sơ'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => handleAction('APPROVE')}
          className="flex-1 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
        >
          {busy ? 'Đang xử lý...' : '✓ Duyệt hồ sơ'}
        </button>
      </div>
    </div>
  )
}

type OnboardingFormProps = {
  onSave: (data: Partial<Candidate>) => Promise<void>
  onReject?: (note?: string) => Promise<void>
}
export function OnboardingForm({ onSave, onReject }: OnboardingFormProps) {
  const documents = ['Bản sao CCCD', 'Hộ khẩu / KT3', 'Giấy khám sức khỏe']
  const [checked, setChecked] = useState<string[]>([])
  const [note, setNote] = useState('')
  const toggle = (document: string) =>
    setChecked((current) =>
      current.includes(document) ? current.filter((item) => item !== document) : [...current, document]
    )
  return (
    <FormShell
      submitLabel="Xác nhận hồ sơ hợp lệ và chuyển sang Đào tạo"
      onReject={onReject ? () => onReject(note) : undefined}
      onSubmit={async (event) => {
        event.preventDefault()
        if (checked.length !== documents.length) throw new Error('Cần xác nhận đủ ba giấy tờ.')
        await onSave({
          status: 'TRAINING',
          subStatus: 'Đang học việc',
          documentChecklist: checked,
          onboardingNote: note,
        })
      }}
    >
      <div>
        <p className={labelClassName}>Kiểm tra giấy tờ</p>
        <div className="space-y-2 rounded-lg border border-slate-300 bg-white p-3">
          {documents.map((document) => (
            <label
              key={document}
              className="flex items-center gap-3 rounded-md px-2 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <input
                type="checkbox"
                checked={checked.includes(document)}
                onChange={() => toggle(document)}
                className="h-4 w-4 accent-emerald-600"
              />
              {document}
            </label>
          ))}
        </div>
      </div>
      <div>
        <label className={labelClassName}>Nhận xét sơ bộ</label>
        <textarea
          required
          rows={4}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          className={`${inputClassName} resize-none`}
          placeholder="Nhập nhận xét sơ bộ về hồ sơ"
        />
      </div>
    </FormShell>
  )
}

type TrainingFormProps = {
  onSave: (data: Partial<Candidate>) => Promise<void>
  onReject?: (note?: string) => Promise<void>
}
export function TrainingForm({ onSave, onReject }: TrainingFormProps) {
  const [score, setScore] = useState('')
  const [notes, setNotes] = useState('')
  return (
    <FormShell
      submitLabel="Hoàn tất Đào tạo và chuyển sang Đánh giá"
      onReject={onReject ? () => onReject(notes) : undefined}
      onSubmit={async (event) => {
        event.preventDefault()
        await onSave({
          status: 'EVALUATION',
          subStatus: 'Chờ xếp hạng',
          trainingScore: Number(score),
          trainingNotes: notes,
        })
      }}
    >
      <div>
        <label className={labelClassName}>Điểm đánh giá đào tạo</label>
        <input
          required
          min="0"
          max="100"
          type="number"
          value={score}
          onChange={(event) => setScore(event.target.value)}
          className={inputClassName}
          placeholder="Nhập điểm từ 0 đến 100"
        />
      </div>
      <div>
        <label className={labelClassName}>Nhận xét kết quả đào tạo</label>
        <textarea
          required
          rows={4}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className={`${inputClassName} resize-none`}
          placeholder="Nhập nhận xét kết quả đào tạo"
        />
      </div>
    </FormShell>
  )
}

type RankingFormProps = {
  candidate: Candidate
  onProvision: (password: string, rank: string, avatar: string) => Promise<void>
  onReject?: (note?: string) => Promise<void>
}
const getSuggestedRank = (score?: number) => {
  if (typeof score === 'number') {
    if (score >= 90) return 'PROFESSIONAL'
    if (score >= 70) return 'STANDARD'
  }
  return 'INTERN'
}
const generateRandomStaffPassword = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz0123456789'
  let randomPart = ''
  for (let i = 0; i < 6; i++) {
    randomPart += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return `Clean${randomPart}`
}
export function RankingForm({ candidate, onProvision, onReject }: RankingFormProps) {
  const rawScore = candidate.trainingScore ?? (candidate as Candidate & { score?: number }).score
  const [avatar, setAvatar] = useState('')
  const [rank, setRank] = useState(() => getSuggestedRank(rawScore))

  useEffect(() => {
    setRank(getSuggestedRank(rawScore))
  }, [rawScore, candidate.id])

  return (
    <FormShell
      submitLabel="Duyệt và tạo tài khoản nhân viên"
      onReject={onReject ? () => onReject(candidate.trainingNotes) : undefined}
      onSubmit={async () => {
        const generatedPassword = generateRandomStaffPassword()
        const avatarToSubmit = avatar.trim() || 'https://ui-avatars.com/api/?name=Staff&background=random'
        await onProvision(generatedPassword, rank, avatarToSubmit)
      }}
    >
      <div className="rounded-xl bg-slate-100 p-4 text-sm">
        <p className="font-semibold text-slate-700">Kết quả đào tạo: {rawScore ?? 'Chưa có'} điểm</p>
        <p className="mt-2 text-slate-700">Nhận xét: {candidate.trainingNotes || 'Chưa có nhận xét'}</p>
      </div>
      <p className="text-sm text-slate-600">
        Tài khoản đăng nhập: <strong>{candidate.email}</strong>. Hệ thống sẽ tự động khởi tạo mật khẩu ngẫu nhiên và gửi thông tin đăng nhập qua email sau khi duyệt.
      </p>
      <AvatarPicker value={avatar} onChange={setAvatar} staff />
      <label className={labelClassName}>
        Xếp hạng (Gợi ý tự động theo điểm đào tạo)
        <select value={rank} onChange={(event) => setRank(event.target.value)} className={inputClassName}>
          <option value="INTERN">Thực tập sinh</option>
          <option value="STANDARD">Tiêu chuẩn</option>
          <option value="PROFESSIONAL">Chuyên nghiệp</option>
        </select>
      </label>
    </FormShell>
  )
}
