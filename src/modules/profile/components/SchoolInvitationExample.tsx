import {useEffect,useState} from "react";
export default function SchoolInvitationExample(){
 const link=`${window.location.origin}/invite?example=school-team`;
 const [qr,setQr]=useState("");
 useEffect(()=>{let active=true;void import("qrcode").then(({default:QRCode})=>QRCode.toDataURL(link,{width:240,margin:3,color:{dark:"#0f172a",light:"#ffffff"}})).then(value=>{if(active)setQr(value);}).catch(()=>{});return()=>{active=false};},[link]);
 return <section aria-label="ตัวอย่างการส่งคำเชิญ" className="mt-4 grid gap-4 rounded-2xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-800 dark:bg-blue-950/40 sm:grid-cols-[minmax(0,1fr)_180px]">
  <div className="min-w-0 space-y-3"><h3 className="font-bold">ลิงก์และ QR ตัวอย่าง</h3><p className="text-sm">สำหรับ teacher@example.com</p>
   <label className="block text-sm font-semibold">ลิงก์คำเชิญตัวอย่าง<input aria-label="ลิงก์คำเชิญตัวอย่าง" readOnly value={link} className="mt-2 w-full min-w-0 rounded-xl border border-blue-200 bg-white p-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"/></label>
   <div className="flex flex-wrap gap-2"><button type="button" disabled className="rounded-xl bg-blue-100 px-3 py-2 text-sm font-semibold text-blue-400">คัดลอกลิงก์เชิญ</button><button type="button" disabled className="rounded-xl border border-blue-200 px-3 py-2 text-sm text-slate-400">บันทึก QR</button></div>
   <p className="text-xs text-slate-600 dark:text-slate-300">ตัวอย่างเท่านั้น ไม่ใช่คำเชิญจริง และใช้เข้าร่วมโรงเรียนไม่ได้</p>
  </div>
  <div className="flex flex-col items-center gap-2"><p className="text-sm font-semibold">QR ตัวอย่าง</p>{qr?<img src={qr} alt="QR ตัวอย่างสำหรับสอนส่งคำเชิญ" width={180} height={180} className="rounded-xl bg-white"/>:<div aria-label="กำลังเตรียม QR ตัวอย่าง" className="loading-skeleton size-44 rounded-xl bg-white"/>}</div>
 </section>;
}
