import AvatarPicker from '../../../components/common/AvatarPicker'
import { adminRequest } from '../../../api/operations'
import { submitStaffReward } from '../../../services/admin/staff.service'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { Service } from '../../../data/mockAdminServices'
import type { Staff, StaffLevel, StaffStatus, StaffViolation } from '../../../data/mockAdminStaff'
import { staffLevelLabels } from '../../../data/mockAdminStaff'

type StaffModalProps = {
  period?: string
  accountOnly?: boolean
  staff: Staff | null
  services: Service[]
  onClose: () => void
  onSave: (staff: Staff, areaEdited: boolean) => void | Promise<void>
}

type StaffTab = 'profile' | 'skills' | 'statistics' | 'violations'

const tabs: { id: StaffTab; label: string }[] = [
  { id: 'profile', label: 'Hồ sơ & Trạng thái' },
  { id: 'skills', label: 'Kỹ năng & Khu vực' },
  { id: 'statistics', label: 'Thống kê' },
  { id: 'violations', label: 'Vi phạm & Kỷ luật' },
]

const inputClassName =
  'w-full bg-white border border-slate-300 text-slate-900 text-sm rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 block p-2.5 transition-colors disabled:bg-slate-100 disabled:text-slate-500'
const labelClassName = 'block mb-1.5 text-sm font-semibold text-slate-700'

const createDraft = (staff: Staff | null, services: Service[]): Staff =>
  staff
    ? { ...staff, violations: [...(staff.violations || [])] }
    : {
        id: `staff-${Date.now()}`,
        fullName: '',
        phone: '',
        identityCard: '',
        status: 'ACTIVE',
        statusNote: '',
        rank: 'INTERN',
        baseFee: null,
        joinDate: new Date().toLocaleDateString('vi-VN'),
        income: 0,
        averageRating: 5.0,
        totalTrips: 0,
        completedBookings: 0,
        cancelledBookings: 0,
        skillIds: services.slice(0, 2).map((service) => service.id),
        areaIds: [],
        violations: [],
      }

export default function StaffModal({ period='CURRENT',
  staff,
  accountOnly = false,
  services,
  onClose,
  onSave,
}: StaffModalProps) {
  const isNew = !staff
  const [draft, setDraft] = useState<Staff>(() => createDraft(staff, services))
  const [activeTab, setActiveTab] = useState<StaffTab>('profile')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [areaOptions, setAreaOptions] = useState<{id: string; name: string}[]>([])
  const [areaSearch, setAreaSearch] = useState('')
  const [areaError, setAreaError] = useState('')
  const [areaEdited, setAreaEdited] = useState(false)
  const normalizeArea = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().trim()
  useEffect(() => {
    if (accountOnly) return
    let active = true
    void adminRequest<{items: {id: number; name: string}[]}>('identity', '/administrative-units/hcm').then(data => {
      if (active) { const options=data.items.map(unit => ({ id: unit.name, name: unit.name })).sort((a,b) => a.name.localeCompare(b.name, 'vi')); setAreaOptions(options); setDraft(previous => ({ ...previous, areaIds: previous.areaIds.filter(id => options.some(area => area.id === id)) })); }
    }).catch(cause => { if (active) setAreaError(cause instanceof Error ? cause.message : 'Chưa tải được phường/xã.') })
    return () => { active = false }
  }, [accountOnly])
  const visibleAreas = areaOptions.filter(area => normalizeArea(area.name).includes(normalizeArea(areaSearch)))

  // Form states for new violation
  const [violationReason, setViolationReason] = useState('Hủy lịch phút chót')
  const [violationPenalty, setViolationPenalty] = useState('')

  // Form states for reward section
  const [selectedBonuses, setSelectedBonuses] = useState<{ [key: string]: boolean }>({
    tripsBonus: (draft.totalTrips || 0) >= 150,
    incomeBonus: (draft.income || 0) >= 20000000,
    ratingBonus: (draft.averageRating || 0) >= 4.9,
  })
  const [rewardSavedMessage, setRewardSavedMessage] = useState<string | null>(null)

  const toggleSkill = (serviceId: string) => {
    setDraft((prev) => ({
      ...prev,
      skillIds: prev.skillIds.includes(serviceId)
        ? prev.skillIds.filter((id) => id !== serviceId)
        : [...prev.skillIds, serviceId],
    }))
  }

  const toggleArea = (areaId: string) => {
    setAreaEdited(true)
    setDraft((prev) => ({
      ...prev,
      areaIds: prev.areaIds.includes(areaId)
        ? prev.areaIds.filter((id) => id !== areaId)
        : [...prev.areaIds, areaId],
    }))
  }

  const updateRank = (rank: StaffLevel) => {
    setDraft((prev) => ({
      ...prev,
      rank,
      baseFee: null,
    }))
  }

  const updateStatus = (status: StaffStatus) => {
    setDraft((prev) => ({
      ...prev,
      status,
      statusNote: status === 'ACTIVE' ? '' : prev.statusNote,
    }))
  }

  const handleAddViolation = (e: FormEvent) => {
    e.preventDefault()
    if (!violationPenalty.trim()) return

    const newViolation: StaffViolation = {
      id: `v-${Date.now()}`,
      date: new Date().toLocaleDateString('vi-VN'),
      reason: violationReason,
      penalty: violationPenalty.trim(),
    }

    setDraft((prev) => ({
      ...prev,
      violations: [newViolation, ...prev.violations],
    }))
    setViolationPenalty('')
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSaving(true); setError('')
    try { await onSave(draft, areaEdited) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thể lưu tài khoản.'); setSaving(false) }
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm transition-opacity"
        role="presentation"
        onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      />

      {/* Slide-over Panel */}
      <section
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col bg-white shadow-2xl h-screen"
        role="dialog"
        aria-modal="true"
        aria-labelledby="staff-modal-title"
      >
        {/* Header */}
        <header className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
              Hồ sơ nhân viên chính thức
            </p>
            <h2 id="staff-modal-title" className="mt-1 text-xl font-bold text-slate-950">
              {isNew ? 'Thêm nhân viên mới' : draft.fullName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ"
            className="flex h-9 w-9 items-center justify-center rounded-full text-2xl text-slate-400 hover:bg-slate-200 hover:text-slate-900 transition"
          >
            ×
          </button>
        </header>

        {/* 4 Internal Tabs */}
        <div className="flex overflow-x-auto border-b border-slate-200 bg-white px-6 pt-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold transition ${
                activeTab === tab.id
                  ? 'border-emerald-600 text-emerald-700'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {tab.label}
              {tab.id === 'violations' && draft.violations.length > 0 && (
                <span className="ml-1.5 rounded-full bg-rose-100 px-2 py-0.5 text-xs text-rose-700 font-bold">
                  {draft.violations.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Form & Tab Content Body */}
        <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
          {error && <p role="alert" className="px-6 py-3 text-red-600">{error}</p>}
          {accountOnly && activeTab !== 'profile' && <p className="px-6 py-6 text-slate-500">Dữ liệu này sẽ hiển thị khi kết nối nghiệp vụ Booking/Finance.</p>}
          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
            {/* TAB 1: Hồ sơ & Trạng thái */}
            {activeTab === 'profile' && (
              <section className="space-y-5">
                {/* Header Card nổi bật: Avatar, Tên, Cấp bậc & Trạng thái */}
                <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-emerald-50/30 p-5 shadow-xs">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-4">
                      <div className="shrink-0">
                        <AvatarPicker
                          value={draft.avatar}
                          disabled={saving}
                          staff
                          onChange={(avatar) => setDraft((previous) => ({ ...previous, avatar }))}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-lg font-bold text-slate-950">
                            {draft.fullName || 'Nhân viên mới'}
                          </h3>
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              draft.rank === 'PROFESSIONAL'
                                ? 'bg-indigo-100 text-indigo-800'
                                : draft.rank === 'STANDARD'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {staffLevelLabels[draft.rank]}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          Mã NV: <span className="font-semibold text-slate-700">#{draft.id}</span> • Tham gia: <span className="font-semibold text-slate-700">{draft.joinDate || 'Chưa cập nhật'}</span>
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              draft.status === 'ACTIVE'
                                ? 'bg-emerald-100 text-emerald-800'
                                : draft.status === 'INACTIVE'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            <span>{draft.status === 'ACTIVE' ? '🟢' : draft.status === 'INACTIVE' ? '🟡' : '🔴'}</span>
                            {draft.status === 'ACTIVE'
                              ? 'Đang hoạt động'
                              : draft.status === 'INACTIVE'
                                ? 'Tạm ngưng'
                                : 'Bị khóa / Hạn chế'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Tóm tắt nhanh: SĐT, Email, Khu vực (List items gọn gàng) */}
                  <div className="mt-4 grid grid-cols-1 gap-2.5 border-t border-slate-200/80 pt-4 text-xs sm:grid-cols-3">
                    <div className="flex items-center gap-2.5 rounded-xl border border-slate-200/70 bg-white px-3 py-2.5">
                      <span className="text-base">📞</span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-slate-400">Số điện thoại</p>
                        <p className="truncate font-semibold text-slate-800">{draft.phone || 'Chưa cập nhật'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 rounded-xl border border-slate-200/70 bg-white px-3 py-2.5">
                      <span className="text-base">✉️</span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-slate-400">Email đăng nhập</p>
                        <p className="truncate font-semibold text-slate-800">{draft.email || 'Chưa cập nhật'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 rounded-xl border border-slate-200/70 bg-white px-3 py-2.5">
                      <span className="text-base">📍</span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-slate-400">Khu vực hoạt động</p>
                        <p className="truncate font-semibold text-slate-800">
                          {draft.areaIds && draft.areaIds.length > 0
                            ? `${draft.areaIds.length} phường/xã`
                            : 'Chưa phân vùng'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Form chỉnh sửa thông tin chi tiết */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
                  <h4 className="text-sm font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2">
                    Thông tin định danh & Hồ sơ
                  </h4>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className={labelClassName}>Họ và tên</label>
                      <input
                        required
                        value={draft.fullName}
                        onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
                        className={inputClassName}
                        placeholder="Nhập họ và tên đầy đủ"
                      />
                    </div>

                    <div>
                      <label className={labelClassName}>Số điện thoại</label>
                      <input
                        required
                        value={draft.phone}
                        onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                        className={inputClassName}
                        placeholder="09xx xxx xxx"
                      />
                    </div>

                    <div>
                      <label className={labelClassName}>Số CCCD / Định danh</label>
                      <input
                        required
                        readOnly={accountOnly}
                        value={draft.identityCard}
                        onChange={(e) => setDraft({ ...draft, identityCard: e.target.value })}
                        className={inputClassName}
                        placeholder="079xxx..."
                      />
                    </div>

                    <div>
                      <label className={labelClassName}>Ngày sinh</label>
                      <input
                        type="date"
                        min="1940-01-01"
                        max={new Date(new Date().getFullYear() - 18, new Date().getMonth(), new Date().getDate()).toLocaleDateString('sv-SE')}
                        value={draft.dateOfBirth || ''}
                        onChange={(event) =>
                          setDraft({
                            ...draft,
                            dateOfBirth: event.target.value,
                            birthYear: event.target.value ? Number(event.target.value.slice(0, 4)) : draft.birthYear,
                          })
                        }
                        className={inputClassName}
                      />
                      {!draft.dateOfBirth && draft.birthYear && (
                        <p className="mt-1 text-xs text-slate-500">
                          Năm sinh: {draft.birthYear} (bổ sung ngày/tháng khi có thông tin).
                        </p>
                      )}
                    </div>

                    <div>
                      <label className={labelClassName}>Giới tính</label>
                      <select
                        value={draft.gender || 'OTHER'}
                        onChange={(event) => setDraft({ ...draft, gender: event.target.value as Staff['gender'] })}
                        className={inputClassName}
                      >
                        <option value="MALE">Nam</option>
                        <option value="FEMALE">Nữ</option>
                        <option value="OTHER">Khác</option>
                      </select>
                    </div>

                    <div>
                      <label className={labelClassName}>Số năm kinh nghiệm</label>
                      <input
                        type="number"
                        min="0"
                        max="80"
                        step="0.5"
                        value={draft.experienceYears ?? 0}
                        onChange={(event) => setDraft({ ...draft, experienceYears: Number(event.target.value) })}
                        className={inputClassName}
                      />
                    </div>

                    <div>
                      <label className={labelClassName}>Cấp bậc (Rank)</label>
                      <select
                        value={draft.rank}
                        onChange={(e) => updateRank(e.target.value as StaffLevel)}
                        className={inputClassName}
                      >
                        <option value="INTERN">Thực tập sinh</option>
                        <option value="STANDARD">Tiêu chuẩn</option>
                        <option value="PROFESSIONAL">Chuyên nghiệp</option>
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className={labelClassName}>Mức phí cơ bản (Base Fee)</label>
                      <input
                        readOnly
                        value={
                          draft.baseFee == null
                            ? 'Áp dụng tự động theo khung cấp bậc & dịch vụ'
                            : `${new Intl.NumberFormat('vi-VN').format(draft.baseFee)} VNĐ/giờ`
                        }
                        className={`${inputClassName} bg-slate-50 font-semibold text-emerald-700`}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className={labelClassName}>Giới thiệu ngắn (Bio)</label>
                      <textarea
                        rows={2}
                        value={draft.bio || ''}
                        maxLength={2000}
                        onChange={(event) => setDraft({ ...draft, bio: event.target.value })}
                        className={`${inputClassName} resize-none`}
                        placeholder="Kinh nghiệm chuyên môn, thế mạnh của nhân viên..."
                      />
                    </div>
                  </div>
                </div>

                {/* Khối Quản lý Trạng thái tài khoản */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-4">
                  <div>
                    <label className={labelClassName}>Trạng thái hoạt động</label>
                    <select
                      value={draft.status}
                      onChange={(e) => updateStatus(e.target.value as StaffStatus)}
                      className={`${inputClassName} font-semibold`}
                    >
                      <option value="ACTIVE">🟢 ACTIVE - Đang hoạt động</option>
                      <option value="INACTIVE">🟡 INACTIVE - Tạm ngưng</option>
                      <option value="LOCKED">🔴 LOCKED - Bị khóa / Hạn chế</option>
                    </select>
                  </div>

                  {draft.status !== 'ACTIVE' && (
                    <div>
                      <label className={labelClassName}>Ghi chú lý do trạng thái *</label>
                      <textarea
                        required
                        value={draft.statusNote}
                        onChange={(e) => setDraft({ ...draft, statusNote: e.target.value })}
                        rows={3}
                        className={`${inputClassName} resize-none`}
                        placeholder="Nhập lý do tạm ngưng hoặc hình thức khóa tài khoản..."
                      />
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* TAB 2: Kỹ năng & Khu vực */}
            {!accountOnly && activeTab === 'skills' && (
              <section className="space-y-6">
                <div>
                  <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-2">
                    Dịch vụ được cấp quyền làm việc
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Tích chọn các dịch vụ nhân viên đã hoàn thành đào tạo và đủ điều kiện thực hiện.
                  </p>

                  <div className="mt-4 space-y-2.5">
                    {services.map((service) => {
                      const isChecked = draft.skillIds.includes(service.id)
                      return (
                        <label
                          key={service.id}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                            isChecked
                              ? 'border-emerald-500 bg-emerald-50/40 ring-1 ring-emerald-500/20'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSkill(service.id)}
                            className="mt-1 h-4 w-4 rounded accent-emerald-600 focus:ring-emerald-500"
                          />
                          <div>
                            <span className="block font-semibold text-slate-900 text-sm">
                              {service.name}
                            </span>
                            <span className="block text-xs text-slate-500 mt-0.5">
                              {service.categoryName}
                            </span>
                          </div>
                        </label>
                      )
                    })}
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-5">
                  <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-2">
                    Phường/xã hoạt động
                  </h3>
                  <input className={inputClassName + ' mt-3'} aria-label="Tìm phường/xã hoạt động" placeholder="Nhập tên phường/xã, có hoặc không dấu" value={areaSearch} onChange={event => setAreaSearch(event.target.value)} />
                  {areaError && <p role="alert" className="mt-2 text-sm text-red-600">{areaError}</p>}
                  <div className="mt-3 grid max-h-80 gap-2.5 overflow-y-auto sm:grid-cols-2">
                    {visibleAreas.map((area) => {
                      const isChecked = draft.areaIds.includes(area.id)
                      return (
                        <label
                          key={area.id}
                          className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm font-medium transition ${
                            isChecked
                              ? 'border-emerald-500 bg-emerald-50/40 text-emerald-900'
                              : 'border-slate-200 text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleArea(area.id)}
                            className="h-4 w-4 rounded accent-emerald-600"
                          />
                          {area.name}
                        </label>
                      )
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* TAB 3: Thống kê */}
            {!accountOnly && activeTab === 'statistics' && (
              <section className="space-y-6">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Chỉ số hiệu suất & Thu nhập
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Tổng hợp kết quả vận hành thực tế từ hệ thống Booking & Finance
                  </p>
                </div>

                {/* 3 KPI Cards nổi bật */}
                <div className="grid gap-3.5 sm:grid-cols-3">
                  {/* Card 1: Tổng chuyến */}
                  <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 shadow-xs flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                        Tổng chuyến
                      </span>
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-100 text-sm">
                        🧹
                      </span>
                    </div>
                    <p className="mt-3 text-2xl font-extrabold text-indigo-950">
                      {draft.totalTrips} <span className="text-xs font-semibold text-indigo-700">ca</span>
                    </p>
                    <p className="mt-1.5 text-[11px] font-medium text-indigo-700">
                      Hoàn thành: <strong>{draft.completedBookings}</strong> • Hủy: <strong>{draft.cancelledBookings}</strong>
                    </p>
                  </div>

                  {/* Card 2: Đánh giá */}
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-xs flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
                        Đánh giá
                      </span>
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-sm">
                        ⭐
                      </span>
                    </div>
                    <p className="mt-3 text-2xl font-extrabold text-amber-900">
                      {draft.averageRating.toFixed(1)} <span className="text-xs font-semibold text-amber-700">/ 5.0</span>
                    </p>
                    <p className="mt-1.5 text-[11px] font-medium text-amber-700">
                      Điểm hài lòng từ khách hàng
                    </p>
                  </div>

                  {/* Card 3: Thu nhập */}
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-xs flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                        Thu nhập
                      </span>
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-sm">
                        💰
                      </span>
                    </div>
                    <p className="mt-3 text-xl font-extrabold text-emerald-900 truncate" title={`${new Intl.NumberFormat('vi-VN').format(draft.income)}đ`}>
                      {new Intl.NumberFormat('vi-VN').format(draft.income)}đ
                    </p>
                    <p className="mt-1.5 text-[11px] font-medium text-emerald-700">
                      Lũy kế theo kỳ đối soát
                    </p>
                  </div>
                </div>

                {/* KHỐI CHÍNH SÁCH & GHI NHẬN THƯỞNG KPI */}
                <div className="rounded-2xl border border-amber-200/90 bg-gradient-to-b from-amber-50/60 to-white p-5 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-amber-200/60 pb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-lg">
                        🎁
                      </span>
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">
                          Chính sách & Ghi nhận Thưởng
                        </h4>
                        <p className="text-xs text-slate-500">
                          Tích chọn các hạng mục KPI đạt chuẩn trong kỳ để đề xuất thưởng
                        </p>
                      </div>
                    </div>
                    {rewardSavedMessage && (
                      <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                        ✓ {rewardSavedMessage}
                      </span>
                    )}
                  </div>

                  <div className="grid gap-2 text-xs">
                    {[
                      {
                        key: 'tripsBonus',
                        title: 'Vượt mốc năng suất (> 150 chuyến/tháng)',
                        amount: '+500.000đ',
                      },
                      {
                        key: 'incomeBonus',
                        title: 'Đạt mốc doanh số thu nhập (> 20.000.000đ)',
                        amount: '+1.000.000đ',
                      },
                      {
                        key: 'ratingBonus',
                        title: 'Duy trì chất lượng đánh giá 5 sao liên tục',
                        amount: '+300.000đ',
                      },
                    ].map((bonus) => {
                      const checked = Boolean(selectedBonuses[bonus.key])
                      return (
                        <label
                          key={bonus.key}
                          className={`flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 transition ${
                            checked
                              ? 'border-amber-400 bg-amber-50/70 text-slate-900 shadow-2xs'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-amber-300'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setSelectedBonuses({
                                  ...selectedBonuses,
                                  [bonus.key]: e.target.checked,
                                })
                              }
                              className="h-4 w-4 rounded accent-amber-500 focus:ring-amber-400"
                            />
                            <span className="font-medium">{bonus.title}</span>
                          </div>
                          <span
                            className={`rounded-md px-2 py-0.5 font-bold ${
                              checked ? 'bg-amber-200/70 text-amber-900' : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {bonus.amount}
                          </span>
                        </label>
                      )
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-4 rounded-xl bg-amber-100/60 px-4 py-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                        Tổng mức thưởng đề xuất
                      </p>
                      <p className="text-lg font-extrabold text-amber-950">
                        {new Intl.NumberFormat('vi-VN').format(
                          (selectedBonuses.tripsBonus ? 500000 : 0) +
                            (selectedBonuses.incomeBonus ? 1000000 : 0) +
                            (selectedBonuses.ratingBonus ? 300000 : 0)
                        )}
                        đ
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={saving}
                      onClick={async () => {
                        setSaving(true)
                        setError('')
                        try {
                          await submitStaffReward(draft.id, { ...selectedBonuses, period })
                          setRewardSavedMessage('Đã lưu đề xuất thưởng')
                        } catch (cause) {
                          setError(cause instanceof Error ? cause.message : 'Chưa lưu được đề xuất thưởng.')
                        } finally {
                          setSaving(false)
                        }
                      }}
                      className="rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-amber-600 active:scale-95 disabled:opacity-50"
                    >
                      🎁 Ghi nhận thưởng
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* TAB 4: Vi phạm & Kỷ luật */}
            {!accountOnly && activeTab === 'violations' && (
              <section className="space-y-6">
                {/* Form Ghi nhận vi phạm mới */}
                <div className="rounded-xl border border-rose-200 bg-rose-50/30 p-4 shadow-sm">
                  <h4 className="text-sm font-bold text-rose-800 flex items-center gap-1.5">
                    <span>⚠️</span> Ghi nhận vi phạm mới
                  </h4>

                  <div className="mt-3 space-y-3">
                    <div>
                      <label className={labelClassName}>Lý do vi phạm</label>
                      <select
                        value={violationReason}
                        onChange={(e) => setViolationReason(e.target.value)}
                        className={inputClassName}
                      >
                        <option>Hủy lịch phút chót</option>
                        <option>Khách phàn nàn về thái độ</option>
                        <option>Vắng mặt không báo trước</option>
                        <option>Vi phạm quy trình an toàn</option>
                        <option>Đi trễ trên 30 phút</option>
                        <option>Lý do khác</option>
                      </select>
                    </div>

                    <div>
                      <label className={labelClassName}>Hình thức xử lý / Chế tài</label>
                      <input
                        required
                        value={violationPenalty}
                        onChange={(e) => setViolationPenalty(e.target.value)}
                        className={inputClassName}
                        placeholder="Ví dụ: Cảnh cáo bằng văn bản, Trừ 200.000 VNĐ..."
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleAddViolation}
                      disabled={!violationPenalty.trim()}
                      className="w-full rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50"
                    >
                      + Ghi nhận vi phạm
                    </button>
                  </div>
                </div>

                {/* Danh sách vi phạm đã có */}
                <div>
                  <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-2">
                    Lịch sử vi phạm ({draft.violations.length})
                  </h3>

                  <div className="mt-4 space-y-3">
                    {draft.violations.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                        Chưa có lịch sử vi phạm nào được ghi nhận.
                      </p>
                    ) : (
                      draft.violations.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-rose-700 text-sm">
                              {item.reason}
                            </span>
                            <span className="text-xs text-slate-400">{item.date}</span>
                          </div>
                          <p className="mt-2 text-xs text-slate-600">
                            <strong className="text-slate-700">Hình thức xử lý:</strong>{' '}
                            {item.penalty}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </section>
            )}
          </div>

          {/* Footer (Sticky bottom) */}
          <footer className="sticky bottom-0 z-10 flex justify-end gap-3 border-t border-slate-200 bg-white px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={saving || (accountOnly && activeTab !== 'profile')}
              className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 transition"
            >
              Lưu thay đổi
            </button>
          </footer>
        </form>
      </section>
    </>
  )
}
