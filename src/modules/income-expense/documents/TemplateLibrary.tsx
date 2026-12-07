import TemplateGallerySkeleton,{TemplateThumbnailSkeleton} from "./TemplateGallerySkeleton";
import {lazy,Suspense,useEffect,useMemo,useRef,useState} from "react";
import type {User} from "firebase/auth";
import type {DocxDraft} from "../../report-form/const/docxDraft";
import {getLibraryTemplate,listLibraryTemplates,listSchoolTemplates,type LibraryTemplate} from "../../../config/services/template-library.service";
import {fillCashbookTemplate,validateSharedCashbookTemplate,type CashbookTemplateMode} from "./cashbookTemplate";
import type {CashbookEntry} from "../../../shared/funtion/types";
import {templatePreviewData} from "./templatePreviewData";
import {DocumentSkeleton} from "../../../shared/components/LoadingSkeleton";
const Thumbnail=lazy(()=>import("./TemplateThumbnail"));
const Preview=lazy(()=>import("../../report-form/components/WordPreviewModal"));
const button="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-40 dark:border-slate-700";
export default function TemplateLibrary({user,mode,disabled,onSelect,school,fiscalYear,entries,balances,range}:{user:User;mode:CashbookTemplateMode;confirmed?:DocxDraft;disabled:boolean;onSelect:(draft:DocxDraft)=>void;school:string;fiscalYear:number;entries:CashbookEntry[];balances?:ReadonlyMap<string,number>;range?:{start:string;end:string}}){
 const [schoolItems,setSchoolItems]=useState<LibraryTemplate[]>([]),[schoolCursor,setSchoolCursor]=useState(""),[schoolPages,setSchoolPages]=useState<string[]>([]),[schoolNext,setSchoolNext]=useState(""),[schoolsLoading,setSchoolsLoading]=useState(false);
 const [items,setItems]=useState<LibraryTemplate[]>([]),[cursor,setCursor]=useState(""),[pages,setPages]=useState<string[]>([]);
 const [next,setNext]=useState(""),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [reload,setReload]=useState(0);
 const cache=useRef(new Map<string,Promise<DocxDraft>>());
 const [preview,setPreview]=useState<DocxDraft>();
 const context=useMemo(()=>templatePreviewData(entries,fiscalYear,mode,balances),[entries,fiscalYear,mode,balances]);
 const previewKey=JSON.stringify({school,fiscalYear,mode,entries:context.entries,balances:context.entries.map(e=>context.balances?.get(e.id)),range});
 const previews=useRef(new Map<string,Promise<DocxDraft>>());
 function load(item:LibraryTemplate){const key=`${user.uid}:${mode}:${item.id}:${item.createdAt}`;let pending=cache.current.get(key);if(!pending){pending=(async()=>{const draft=await getLibraryTemplate(user,item);if(!draft)throw new Error("ไม่พบเทมเพลตที่ยืนยันแล้ว");return draft;})();cache.current.set(key,pending);void pending.catch(()=>cache.current.delete(key));}return pending;}
 function prepare(item:LibraryTemplate){const key=`${item.id}:${item.createdAt}:${previewKey}`;let pending=previews.current.get(key);if(!pending){pending=(async()=>{const draft=await load(item);const bytes=await fillCashbookTemplate(new Uint8Array(draft.bytes),mode,context.entries,school,fiscalYear,"",context.balances,context.sample?undefined:range);return {...draft,bytes:new Uint8Array(bytes).buffer};})();if(previews.current.size>20)previews.current.clear();previews.current.set(key,pending);void pending.catch(()=>previews.current.delete(key));}return pending;}
 async function inspect(item:LibraryTemplate){if(busy)return;setBusy(true);setError("");try{setPreview(await prepare(item));}catch{setError("เปิดตัวอย่างไม่สำเร็จ กรุณาลองใหม่");}finally{setBusy(false);}}
 useEffect(()=>{let active=true;setLoading(true);setError("");void listLibraryTemplates(user,mode,cursor).then(result=>{if(active){setItems(result.items);setNext(result.nextCursor);}}).catch(()=>{if(active)setError("โหลดคลังเทมเพลตไม่สำเร็จ กรุณาลองใหม่");}).finally(()=>{if(active)setLoading(false);});return()=>{active=false};},[user,mode,cursor,reload]);
 useEffect(()=>{let active=true;setSchoolsLoading(true);void listSchoolTemplates(user,mode,schoolCursor).then(result=>{if(active){setSchoolItems(result.items);setSchoolNext(result.nextCursor);}}).catch(()=>{if(active)setError("โหลดแบบของโรงเรียนต่าง ๆ ไม่สำเร็จ กรุณาลองใหม่");}).finally(()=>{if(active)setSchoolsLoading(false);});return()=>{active=false};},[user,mode,schoolCursor,reload]);
 async function select(item:LibraryTemplate){if(busy||disabled)return;setBusy(true);setError("");try{const draft=await load(item);await validateSharedCashbookTemplate(new Uint8Array(draft.bytes),mode);onSelect(draft);}catch{setError("เปิดเทมเพลตไม่สำเร็จ กรุณาลองใหม่");}finally{setBusy(false);}}

 return <>
 <section className="space-y-3">
  <div className="space-y-3">
   {error&&<p role="alert" className="text-sm text-red-600">{error} <button className="underline" onClick={()=>setReload(v=>v+1)}>ลองใหม่</button></p>}
   {loading||schoolsLoading?<TemplateGallerySkeleton label="กำลังโหลดคลังเทมเพลต…"/>:<>
    {[...schoolItems,...items].length?<div className="grid gap-3 sm:grid-cols-2">{[...schoolItems,...items].filter((item,index,all)=>all.findIndex(other=>other.id===item.id)===index).map(item=><article key={item.id} className="flex min-w-0 flex-col items-start rounded-xl bg-slate-50 p-4 dark:bg-slate-800"><Suspense fallback={<TemplateThumbnailSkeleton/>}><Thumbnail key={`${user.uid}:${mode}:${item.id}:${item.createdAt}:${previewKey}`} name={item.name} load={()=>prepare(item)}/></Suspense><h4 className="break-words font-semibold">{item.name}</h4><p className="mb-3 mt-1 whitespace-pre-wrap break-words text-sm text-slate-500">{item.description||"แบบเอกสารพร้อมใช้งาน"}</p><div className="mt-auto flex flex-wrap gap-2"><button type="button" className={button} disabled={busy} onClick={()=>void inspect(item)}>ดูตัวอย่าง</button><button type="button" className={`${button} bg-blue-600 text-white`} disabled={disabled||busy} onClick={()=>void select(item)}>ใช้เทมเพลตนี้</button></div></article>)}</div>:!error&&!schoolsLoading&&<p className="text-sm text-slate-500">ยังไม่มีเทมเพลตในหน้านี้</p>}
    {(pages.length>0||next)&&<div className="flex items-center justify-end gap-3 text-sm"><button className={button} disabled={!pages.length||busy} onClick={()=>{setCursor(pages.at(-1)||"");setPages(p=>p.slice(0,-1));}}>ก่อนหน้า</button><span>หน้า {pages.length+1}</span><button className={button} disabled={!next||busy} onClick={()=>{setPages(p=>[...p,cursor]);setCursor(next);}}>ถัดไป</button></div>}
   </>}
   {(schoolPages.length>0||schoolNext)&&<div className="flex items-center justify-end gap-3 text-sm"><span>แบบของโรงเรียน · หน้า {schoolPages.length+1}</span><button className={button} disabled={!schoolPages.length||busy||schoolsLoading} onClick={()=>{setSchoolCursor(schoolPages.at(-1)||"");setSchoolPages(p=>p.slice(0,-1));}}>โรงเรียนก่อนหน้า</button><button className={button} disabled={!schoolNext||busy||schoolsLoading} onClick={()=>{setSchoolPages(p=>[...p,schoolCursor]);setSchoolCursor(schoolNext);}}>โรงเรียนถัดไป</button></div>}
  </div>
 </section>
 {preview&&<Suspense fallback={<DocumentSkeleton label="กำลังเปิดตัวอย่าง…"/>}><Preview bytes={new Uint8Array(preview.bytes)} name={preview.name} readOnly onClose={()=>setPreview(undefined)} sourceNote={context.sample?"ข้อมูลตัวอย่าง · โรงเรียนนี้ยังไม่มีรายการตามตัวกรอง · ไม่บันทึกลงบัญชี":"ข้อมูลของโรงเรียนที่กำลังดู · สูงสุด 10 รายการล่าสุด · ยังไม่ได้เลือกใช้"}/></Suspense>}
 </>;
}
