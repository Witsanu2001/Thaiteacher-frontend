import type {HTMLAttributes} from "react";

type Props=HTMLAttributes<HTMLSpanElement>&{size?:number};
export function LoadingSkeleton({size=18,className="",style,...props}:Props){
 return <span {...props} aria-hidden={props["aria-label"]?undefined:true} className={`loading-skeleton inline-block shrink-0 rounded bg-slate-300/60 dark:bg-slate-600/60 ${className}`} style={{width:size,height:size,...style}}/>;
}
export default function PageSkeleton({label="กำลังโหลดข้อมูล"}:{label?:string}){
 return <div role="status" aria-label={label} className="w-full space-y-5 p-4 sm:p-6">
   <span className="sr-only">{label}</span>
   <div className="loading-skeleton h-8 w-48 rounded-lg bg-slate-200 dark:bg-slate-800"/>
   <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({length:4},(_,i)=><div key={i} className="loading-skeleton h-28 rounded-2xl bg-slate-200 dark:bg-slate-800"/>)}</div>
   <div className="space-y-4 rounded-2xl border border-slate-200 p-5 dark:border-slate-800">{Array.from({length:6},(_,i)=><div key={i} aria-hidden="true" className="grid grid-cols-[2fr_1fr_1fr_1fr] gap-4 border-b border-slate-100 py-3 dark:border-slate-800">{Array.from({length:4},(_,column)=><div key={column} className="loading-skeleton h-5 rounded bg-slate-200 dark:bg-slate-800"/>)}</div>)}</div>
 </div>;
}


export function ListSkeleton({label="กำลังโหลดข้อมูล",rows=5}:{label?:string;rows?:number}){
 return <div role="status" aria-label={label} className="divide-y divide-slate-200 dark:divide-slate-800">
  <span className="sr-only">{label}</span>
  {Array.from({length:rows},(_,index)=><div key={index} aria-hidden="true" className="flex items-center gap-4 p-5">
   <div className="loading-skeleton size-12 shrink-0 rounded-xl bg-slate-200 dark:bg-slate-800"/>
   <div className="flex-1 space-y-3"><div className="loading-skeleton h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-800"/><div className="loading-skeleton h-3 w-1/3 rounded bg-slate-200 dark:bg-slate-800"/></div>
   <div className="loading-skeleton h-9 w-24 rounded-lg bg-slate-200 dark:bg-slate-800"/>
  </div>)}
 </div>;
}

export function DocumentSkeleton({label="กำลังเตรียมเอกสาร"}:{label?:string}){
 return <div role="status" aria-label={label} className="min-w-0 rounded-xl bg-slate-100 p-4 dark:bg-slate-950 print:hidden">
  <span className="sr-only">{label}</span>
  <div aria-hidden="true" className="mx-auto min-h-[440px] w-full max-w-[794px] space-y-7 rounded-sm bg-white p-8 shadow-sm dark:bg-slate-900 sm:p-12">
   <div className="loading-skeleton mx-auto h-6 w-1/2 rounded bg-slate-200 dark:bg-slate-700"/>
   <div className="loading-skeleton mx-auto h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-700"/>
   <div className="space-y-4 pt-4">{Array.from({length:7},(_,i)=><div key={i} className={`loading-skeleton h-4 rounded bg-slate-200 dark:bg-slate-700 ${i===6?"w-2/3":"w-full"}`}/>)}</div>
   <div className="loading-skeleton ml-auto h-16 w-1/3 rounded bg-slate-200 dark:bg-slate-700"/>
  </div>
 </div>;
}
export function FormSkeleton({label="กำลังโหลดการตั้งค่า"}:{label?:string}){
 return <div role="status" aria-label={label} className="space-y-5 p-5">
  <span className="sr-only">{label}</span>
  {Array.from({length:3},(_,i)=><div key={i} aria-hidden="true" className="space-y-2">
   <div className="loading-skeleton h-3 w-1/3 rounded bg-slate-200 dark:bg-slate-800"/>
   <div className="loading-skeleton h-11 w-full rounded-lg bg-slate-200 dark:bg-slate-800"/>
  </div>)}
 </div>;
}
