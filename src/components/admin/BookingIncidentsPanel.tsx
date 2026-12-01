import { getStaff } from '../../api/identity'
import AdminWorkBadge from './AdminWorkBadge'
import { useState } from 'react'
import { adminRequest } from '../../api/operations'
import { useAdminResource } from '../../hooks/useAdminResource'
type Attachment = { type: 'image' | 'video'; url: string }
type Incident={id:number;bookingId:number;bookingCode:string;reporterRole:string;reason:string;status:string;staffId?:number;createdAt:string;staffName?:string;attachments?:Attachment[]}
const load=async()=>{const [rows,staff]=await Promise.all([adminRequest<Incident[]>('booking','/admin/incidents'),getStaff()]);return rows.map(row=>({...row,staffName:staff.find(p=>p.id===String(row.staffId))?.fullName}))}

function IncidentAttachments({ attachments }: { attachments?: Attachment[] }) {
  if (!attachments?.length) return null
  return <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
    {attachments.map((attachment, index) => (
      <div key={attachment.url} className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
        {attachment.type === 'video' ? (
          <video src={attachment.url} aria-label={`Video khiếu nại ${index + 1}`}
            controls playsInline preload="none" className="aspect-video w-full bg-slate-950 object-contain" />
        ) : (
          <a href={attachment.url} target="_blank" rel="noreferrer" className="block">
            <img src={attachment.url} alt={`Ảnh khiếu nại ${index + 1}`}
              loading="lazy" referrerPolicy="no-referrer" className="aspect-video w-full object-contain" />
          </a>
        )}
        <a href={attachment.url} target="_blank" rel="noreferrer"
          className="block px-3 py-2 text-xs font-semibold text-emerald-800">
          Mở {attachment.type === 'video' ? 'video' : 'ảnh'} {index + 1}
        </a>
      </div>
    ))}
  </div>
}
export default function BookingIncidentsPanel(){
  const resource=useAdminResource(load,[]),[busy,setBusy]=useState(false),[error,setError]=useState('')
  const resolve=async(item:Incident)=>{setBusy(true);setError('');try{await adminRequest('booking','/admin/incidents/'+item.id,'PATCH',{status:item.status==='OPEN'?'RESOLVED':'OPEN'});resource.retry()}catch(cause){setError(cause instanceof Error?cause.message:'Chưa cập nhật được sự cố.')}finally{setBusy(false)}}
  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="font-bold">Báo cáo sự cố trong ca làm<AdminWorkBadge target="/admin/bookings#booking-incidents" /></h2>
      {resource.loading && <p>Đang tải...</p>}
      {(error || resource.error) && <p role="alert">{error || resource.error} <button onClick={resource.retry}>Thử lại</button></p>}
      {!resource.loading && !resource.data.length && <p className="text-sm text-slate-500">Chưa có báo cáo sự cố.</p>}
      {resource.data.map(item => (
        <article key={item.id} className="border-t pt-3 text-sm">
          <p className="font-semibold">{item.bookingCode} • {item.reporterRole} • {item.status}</p>
          <p className="mt-1 text-xs text-slate-500">
            {new Date(item.createdAt).toLocaleString('vi-VN')} · {item.staffName || (item.staffId ? `Nhân viên #${item.staffId}` : 'Đơn hàng / chưa xác định nhân viên')}
          </p>
          <p className="whitespace-pre-wrap">{item.reason}</p>
          <IncidentAttachments attachments={item.attachments} />
          <button className="mt-2 text-emerald-700" disabled={busy} onClick={() => void resolve(item)}>
            {item.status === 'OPEN' ? 'Xác nhận đã xử lý' : 'Mở lại báo cáo'}
          </button>
        </article>
      ))}
    </section>
  )
}
