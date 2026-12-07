import {useState} from "react";
import axios from "axios";
import type {User} from "firebase/auth";
import {adminSetAIAccess,type UserProfile} from "../../../config/services/users.service";
import {ListSkeleton} from "../../../shared/components/LoadingSkeleton";
export default function AdminAIAccessPanel({user,users,loading,now,onUserUpdated}:{user:User;users:UserProfile[];loading:boolean;now:number;onUserUpdated:(profile:UserProfile)=>void}){
 const [busy,setBusy]=useState<string>();const [error,setError]=useState("");const [notice,setNotice]=useState("");
 const paid=users.filter(profile=>profile.plan==="paid");
 async function change(profile:UserProfile,enabled:boolean){
  if(busy)return;setBusy(profile.uid);setError("");setNotice("");
  try{const updated=await adminSetAIAccess(user,profile.uid,enabled);onUserUpdated(updated);setNotice(`${enabled?"เปิด":"ปิด"}สิทธิ์ AI ให้ ${profile.displayName||profile.email} แล้ว`);}
  catch(reason){const code=axios.isAxiosError(reason)?reason.response?.data?.error:"";setError(code==="ai_paid_subscription_required"?"เปิด AI ไม่ได้ บัญชีต้องเป็นแพ็กเกจชำระเงินที่ยังไม่หมดอายุ กรุณาโหลดรายชื่อใหม่":code==="forbidden"?"เฉพาะ supperAdmin เท่านั้นที่จัดการสิทธิ์ AI ได้":"บันทึกสิทธิ์ AI ไม่สำเร็จ กรุณาลองใหม่");}
  finally{setBusy(undefined);}
 }
 const date=(value?:string|null)=>value?new Date(value).toLocaleDateString("th-TH",{day:"numeric",month:"short",year:"numeric"}):"—";
 return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
  <div className="border-b border-slate-200 p-5 dark:border-slate-800"><h2 className="font-bold">สิทธิ์ AI สำหรับบัญชีชำระเงิน</h2><p className="mt-2 text-sm text-slate-500">เปิด–ปิดได้เป็นรายคน สิทธิ์ AI สิ้นสุดตามวันหมดอายุแพ็กเกจ โดยไม่เปลี่ยนราคาและวันหมดอายุเดิม</p><p className="mt-1 text-xs text-slate-500">บัญชีฟรีตลอดชีพและ supperAdmin ใช้ AI ได้อยู่แล้ว</p></div>
  {error&&<p role="alert" className="m-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-300">{error}</p>}
  {notice&&<p role="status" className="m-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">{notice}</p>}
  {loading?<ListSkeleton/>:!paid.length?<p className="p-8 text-center text-sm text-slate-500">ไม่พบบัญชีชำระเงินที่ตรงกับการค้นหา</p>:<div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm"><thead className="bg-slate-50 text-slate-500 dark:bg-slate-800"><tr><th className="p-4">ผู้ใช้ / โรงเรียน</th><th className="p-4">แพ็กเกจสิ้นสุด</th><th className="p-4">สิทธิ์ AI</th><th className="p-4 text-right">เปิดใช้งาน</th></tr></thead><tbody className="divide-y divide-slate-100 dark:divide-slate-800">{paid.map(profile=>{
   const active=(!profile.status||profile.status==="active")&&profile.role!=="supperAdmin"&&Date.parse(profile.paidUntil||"")>now;
   const enabled=active&&Date.parse(profile.aiPaidUntil||"")>now;
   return <tr key={profile.uid}><th scope="row" className="p-4 font-normal"><b>{profile.displayName||profile.email}</b><span className="mt-1 block text-xs text-slate-500">{profile.email}<br/>{profile.schoolName}</span></th><td className="p-4">{date(profile.paidUntil)}{!active&&<span className="mt-1 block text-xs text-amber-700">แพ็กเกจหมดอายุหรือบัญชีไม่พร้อมใช้งาน</span>}</td><td className="p-4"><span className={enabled?"text-emerald-700 dark:text-emerald-300":"text-slate-500"}>{enabled?`ใช้ AI ได้ถึง ${date(profile.aiPaidUntil)}`:"ยังไม่เปิด AI"}</span></td><td className="p-4 text-right"><button type="button" role="switch" aria-label={`สิทธิ์ AI ${profile.email}`} aria-checked={enabled} disabled={!active||Boolean(busy)} onClick={()=>void change(profile,!enabled)} className={`rounded-full border px-4 py-2 font-semibold disabled:opacity-40 ${enabled?"border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200":"border-slate-300 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"}`}>{busy===profile.uid?"กำลังบันทึก…":enabled?"เปิด":"ปิด"}</button></td></tr>;
  })}</tbody></table></div>}
 </section>;
}
