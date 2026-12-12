import {useExportQuota,ExportQuotaNotice} from "../../../shared/components/ExportQuota";
import TemplateGallerySkeleton from "./TemplateGallerySkeleton";
import {DocumentSkeleton} from "../../../shared/components/LoadingSkeleton";
import {LoadingSkeleton as Loader2} from "../../../shared/components/LoadingSkeleton";
import {lazy,Suspense,useEffect,useMemo,useRef,useState} from "react";
import type {User} from "firebase/auth";
import axios from "axios";
import {Eye,Sparkles,X} from "lucide-react";
import {useFinanceReadOnly} from "../../../shared/FinanceAccess";
import {activeDataVersion} from "../../../shared/funtion/scopedStorage";
import {toast} from "../../../shared/funtion/toastStore";
import type {CashbookEntry} from "../../../shared/funtion/types";
import {deleteWordDocument,readWordDocument,writeWordDocument,type RemoteWordDraft} from "../../../config/services/word-document.service";
import {deleteDocxDraft,docxFileName,readDocxDraft,writeDocxDraft,type DocxDraft} from "../../report-form/const/docxDraft";
import type {AiDocument} from "../../gimini-ai/const/aiDocument";
import type {AiWordEditorHandle} from "../../gimini-ai/components/AiWordEditor";
import ThaiDatePicker from "../../../shared/components/ThaiDatePicker";
import {thaiDate} from "../../../shared/funtion/thaiDate";
import {documentDateRange,filterDocumentEntries,type DocumentDateMode} from "./documentFilters";
import {normalizeCashbookDocument} from "./normalizeCashbookDocument";
import {generateCashbookTemplate} from "./generateCashbookTemplate";
import {fillCashbookTemplate,templateFields,validateCashbookTemplate,type CashbookTemplateMode} from "./cashbookTemplate";
import TemplateColumns from "./TemplateColumns";
import TemplateLibrary from "./TemplateLibrary";
const Editor=lazy(()=>import("../../gimini-ai/components/AiWordEditor"));
const Preview=lazy(()=>import("../../report-form/components/WordPreviewModal"));
const button="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700";
const input="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800";
type Candidate={source:AiDocument;bytes?:Uint8Array;name:string;generation:number};
const sourceForName=(name:string):AiDocument=>({title:name.replace(/\.docx$/i,""),blocks:[{kind:"paragraph",text:"",rows:[]}]});

export default function CashbookDocuments({user,viewAsUid,school,fiscalYear,entries:allEntries,period:_period,balances:initialBalances,categories=[],getBalances,aiAllowed=false,demo=false,initialPanel,onDismiss}: {
 user?:User;viewAsUid?:string;school:string;fiscalYear:number;entries:CashbookEntry[];period:string;balances?:ReadonlyMap<string,number>;categories?:string[];getBalances?:(category:string)=>ReadonlyMap<string,number>;aiAllowed?:boolean;demo?:boolean;initialPanel:"template"|"export";onDismiss:()=>void;
}){
 const readOnly=useFinanceReadOnly();
 const quota=useExportQuota();
 const [sortOrder,setSortOrder]=useState<"newest"|"oldest">("newest");
 const [dateMode,setDateMode]=useState<DocumentDateMode>("all");
 const fiscalStart=`${fiscalYear-544}-10-01`, fiscalEnd=`${fiscalYear-543}-09-30`;
 const [month,setMonth]=useState(()=>allEntries.at(-1)?.date.slice(0,7)||fiscalStart.slice(0,7));
 const [startDate,setStartDate]=useState(fiscalStart);
 const [endDate,setEndDate]=useState(fiscalEnd);
 const [fund,setFund]=useState("");
 const range=useMemo(()=>documentDateRange(dateMode,month,startDate,endDate),[dateMode,month,startDate,endDate]);
 const filterError=range&&(!range.start||!range.end)?"กรุณาเลือกวันที่ให้ครบ":range&&range.start>range.end?"วันที่เริ่มต้นต้องไม่เกินวันที่สิ้นสุด":range&&(range.start<fiscalStart||range.end>fiscalEnd)?`กรุณาเลือกวันที่ในปีงบประมาณ ${fiscalYear}`:"";
 const entries=useMemo(()=>filterError?[]:filterDocumentEntries(allEntries,fund,range,sortOrder),[allEntries,fund,range,sortOrder,filterError]);
 const balances=useMemo(()=>getBalances?getBalances(fund):initialBalances,[getBalances,fund,initialBalances]);
 const period=`${range?`${thaiDate(range.start)} – ${thaiDate(range.end)}`:`ทุกวันในปีงบประมาณ ${fiscalYear}`} · ${fund||"ทุกประเภทเงิน"}`;
 const fundOptions=[...new Set([...categories,...allEntries.map(entry=>entry.category)])];
 const months=Array.from({length:12},(_,index)=>{const d=new Date(Date.UTC(fiscalYear-544,9+index,1));return {value:d.toISOString().slice(0,7),label:new Intl.DateTimeFormat("th-TH",{month:"long",year:"numeric",timeZone:"Asia/Bangkok"}).format(d)};});
 const [panel,setPanel]=useState<"template"|"export"|null>(initialPanel);
 const [gallery,setGallery]=useState(true);
 const [creatingNew,setCreatingNew]=useState(false);
 const [mode,setMode]=useState<CashbookTemplateMode>("register");
 const [remote,setRemote]=useState<RemoteWordDraft>();
 const [loadedKey,setLoadedKey]=useState("");
 const [local,setLocal]=useState<DocxDraft>();
 const [file,setFile]=useState<File|null>(null);
 const [candidate,setCandidate]=useState<Candidate>();
 const [editingTemplate,setEditingTemplate]=useState(false);
 const [sampleEditable,setSampleEditable]=useState(false);
 const [sampleChanged,setSampleChanged]=useState(false);
 const sampleEditor=useRef<AiWordEditorHandle>(null);
 const [sampleReady,setSampleReady]=useState(false);
 const preparedSample=useRef<{bytes:Uint8Array;identity:string;generation:number}|null>(null);
 const [sampleBytes,setSampleBytes]=useState<Uint8Array>();
 const [sampleScope,setSampleScope]=useState("pending");
 const [sampleError,setSampleError]=useState("");
 const [ready,setReady]=useState(false);
 const [busy,setBusy]=useState(false);
 const [improvement,setImprovement]=useState("");
 const [extraInformation,setExtraInformation]=useState("");
 const [reading,setReading]=useState(false);
 const [error,setError]=useState("");
 function reportError(message:string){
  const readable=message.replace(/\{\{\s*([^}]+)\s*\}\}/g,(_,field:string)=>({date:"วันที่",period:"ช่วงข้อมูล",school:"ชื่อโรงเรียน",fiscalYear:"ปีงบประมาณ","item.date":"วันที่ในตาราง","item.description":"รายการในตาราง",description:"รายการ"}[field.trim()] || "ช่องข้อมูล"));
  setError(readable); if(readable) toast.error(readable);
 }
 const [selected,setSelected]=useState("");
 const [preview,setPreview]=useState<{bytes:Uint8Array;name:string;template:boolean;scope?:string;archiveDate?:string;archivePeriod?:string}>();
 const editor=useRef<AiWordEditorHandle>(null);
 const abort=useRef<AbortController|null>(null);
 const generation=useRef(0);
 const action=useRef(false);
 const identity=`${user?.uid || "demo"}:${viewAsUid || "self"}:${activeDataVersion()}:${school}:${mode}`;
 const localKey=`cashbook-document-template:${identity}`;
 const remoteKey=`cashbook-template:${mode}:school`;
 const loaded=loadedKey===identity;
 const isOpen=panel!==null;
 const disabled=readOnly||demo||!user;
 useEffect(()=>()=>abort.current?.abort(),[]);
 useEffect(()=>{
  if(!isOpen||!user||demo)return;
  let active=true;
  void Promise.all([readWordDocument(user,remoteKey,viewAsUid),readDocxDraft(`ai-word:${localKey}`).catch(()=>undefined)]).then(([saved,draft])=>{
   if(!active)return;setRemote(saved);setLocal(draft);setLoadedKey(identity);
   if(panel==="template"){if(saved)openDraft(saved,true);else setGallery(true);}
  }).catch(()=>{if(active)reportError("โหลดเทมเพลตจากระบบไม่สำเร็จ กรุณาปิดแล้วเปิดใหม่ ยังไม่สามารถบันทึกทับได้");});
  return()=>{active=false;};
 },[isOpen,user,viewAsUid,demo,remoteKey,localKey,identity]);
 useEffect(()=>{
  if(!candidate?.bytes||editingTemplate)return;
  const prepared=preparedSample.current;
  if(prepared?.bytes===candidate.bytes&&prepared.identity===identity&&prepared.generation===candidate.generation)return;
  let active=true;setSampleEditable(false);setSampleChanged(false);setSampleBytes(undefined);setSampleError("");
  const latest=[...entries].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,mode==="single"?1:10);
  if(!latest.length){setSampleError("ยังไม่มีรายการรับ–จ่ายสำหรับแสดงตัวอย่าง กรุณาบันทึกรายการก่อน");return;}
  // Hash the original template and data, never ZIP timestamps in generated bytes.
  // Keep this scope fixed until the explicit document-edit session changes.
  let hash=2166136261;for(const byte of candidate.bytes)hash=Math.imul(hash^byte,16777619);
  const context=JSON.stringify({latest,school,fiscalYear,period,range,balances:latest.map(entry=>[entry.id,balances?.get(entry.id)])});
  for(const char of context)hash=Math.imul(hash^char.charCodeAt(0),16777619);
  const scope=`${candidate.bytes.length}-${(hash>>>0).toString(16)}`;
  void fillCashbookTemplate(candidate.bytes,mode,latest,school,fiscalYear,period,balances,range).then(bytes=>{if(active){preparedSample.current={bytes:candidate.bytes!,identity,generation:candidate.generation};setSampleReady(false);setSampleScope(scope);setSampleBytes(bytes);setSampleEditable(true);}}).catch(()=>{if(active)setSampleError("รูปแบบเอกสารยังเติมข้อมูลไม่ได้ กรุณาให้ AI สร้างใหม่ หรือตรวจรูปแบบขั้นสูง");});
  return()=>{active=false;};
 },[candidate,editingTemplate,entries,mode,school,fiscalYear,period,range,identity]);
 async function latestTemplateBuffer(){
  if(editingTemplate){if(!ready)throw new Error("เอกสารยังโหลดไม่เสร็จ กรุณารอสักครู่");return editor.current!.save(true);}
  if(sampleEditable||sampleChanged){
   if(!candidate?.bytes||!sampleBytes||(sampleEditable&&!sampleReady))throw new Error("เอกสารยังโหลดไม่เสร็จ กรุณารอสักครู่");
   const edited=sampleEditable?new Uint8Array(await sampleEditor.current!.save(true)):sampleBytes;
   const {restoreCashbookTemplate}=await import("./restoreCashbookTemplate");
   return new Uint8Array(await restoreCashbookTemplate(candidate.bytes,sampleBytes,edited)).buffer;
  }
  if(!candidate?.bytes)throw new Error("ยังไม่มีเอกสารสำหรับบันทึก");
  return new Uint8Array(candidate.bytes).buffer;
 }
 async function showSample(){
  try{const buffer=await latestTemplateBuffer();setCandidate(current=>current?{...current,bytes:new Uint8Array(buffer)}:current);setEditingTemplate(false);}catch{reportError("เตรียมตัวอย่างไม่สำเร็จ กรุณารอให้เอกสารโหลดเสร็จแล้วลองใหม่");}
 }
 async function close(){
  if(busy)return;
  if(candidate&&!window.confirm("ร่างนี้ยังไม่ได้ยืนยันลงฐานข้อมูล ต้องการปิดหรือไม่? ร่าง Word จะเก็บไว้ในเครื่อง"))return;
  if(candidate&&(editingTemplate||sampleEditable)){try{const buffer=await latestTemplateBuffer();await writeDocxDraft(`ai-word:${localKey}`,{name:docxFileName(candidate.name),bytes:buffer,savedAt:Date.now()});}catch{reportError("เก็บร่างในเครื่องไม่สำเร็จ กรุณาเปิด Preview และดาวน์โหลด Word ก่อนปิด");return;}}
  setCandidate(undefined);setReady(false);setPanel(null);setFile(null);reportError("");onDismiss();
 }
 function changeMode(next:CashbookTemplateMode){
  if(busy||next===mode)return;
  if(candidate&&!window.confirm("เปลี่ยนชนิดเอกสาร? ร่างนี้ยังไม่ได้ยืนยันลงฐานข้อมูล"))return;
  setCandidate(undefined);setEditingTemplate(false);setReady(false);setFile(null);setRemote(undefined);setLocal(undefined);setMode(next);reportError("");
 }
 async function generate(refine=false){
  if((!refine&&!file)||disabled||!aiAllowed||action.current)return;
  if(candidate&&!refine&&!window.confirm("สร้างเทมเพลตใหม่แทนร่างปัจจุบันหรือไม่?"))return;
  action.current=true;setBusy(true);setReading(true);reportError("");const controller=new AbortController();abort.current=controller;
  const timeout=setTimeout(()=>controller.abort(new DOMException("AI timed out","TimeoutError")),65000);
  try{
   if(candidate&&editingTemplate&&ready)await editor.current?.save(true);
   let sourceFile=file;
   if(refine){
    if(!candidate||!improvement.trim())throw new Error("กรุณาบอกสิ่งที่ต้องการปรับปรุง");
    const buffer=await latestTemplateBuffer();
    sourceFile=new File([buffer],docxFileName(candidate.name),{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
   }
   const doc=await generateCashbookTemplate(sourceFile!,mode,()=>user!.getIdToken(),controller.signal,viewAsUid,refine?improvement.trim():"",extraInformation.trim());
   const {buildAiDocument}=await import("../../gimini-ai/const/buildAiDocument");
   const clean=normalizeCashbookDocument(doc,mode);
   const templateBytes=await buildAiDocument(clean);
   setEditingTemplate(false);setReady(false);setCandidate({source:clean,bytes:templateBytes,name:docxFileName(doc.title),generation:++generation.current});
   try{await writeDocxDraft(`ai-word:${localKey}`,{name:docxFileName(doc.title),bytes:new Uint8Array(templateBytes).buffer,savedAt:Date.now()});}catch{reportError("สร้างตัวอย่างแล้ว แต่พื้นที่เก็บร่างในเครื่องไม่พร้อม กรุณายืนยันบันทึกก่อนออกจากหน้า");}
  }catch(cause){if(!controller.signal.aborted)reportError(cause instanceof Error?cause.message:"สร้างเทมเพลตไม่สำเร็จ");else reportError(controller.signal.reason?.name==="TimeoutError"?"AI ใช้เวลานานเกินไป กรุณาลองใหม่":"ยกเลิกการอ่านเอกสารแล้ว สามารถลองใหม่ได้");}
  finally{clearTimeout(timeout);action.current=false;setReading(false);setBusy(false);}
 }
 function openDraft(draft:DocxDraft,_edit=false){
  setCreatingNew(false);
  setGallery(false);
  setSampleChanged(false);setSampleEditable(false);setEditingTemplate(false);setReady(false);reportError("");setCandidate({source:sourceForName(draft.name),bytes:new Uint8Array(draft.bytes),name:draft.name,generation:++generation.current});
 }
 async function removeTemplate(){
  if(!remote||disabled||!loaded||action.current)return;
  if(!window.confirm(`ลบเทมเพลต “${remote.name}” ของ${school} (${mode==="register"?"รายงานรวม":"เอกสารรายรายการ"})? รายการรับ–จ่ายและแบบของโรงเรียนอื่นจะยังอยู่`))return;
  action.current=true;setBusy(true);reportError("");
  try{
   await deleteWordDocument(user!,remoteKey,remote.version,viewAsUid);
   setRemote(undefined);setLocal(undefined);setCandidate(undefined);setSampleEditable(false);setSampleChanged(false);setSampleBytes(undefined);setReady(false);setGallery(true);setPanel("template");
   try{await deleteDocxDraft(`ai-word:${localKey}`);}catch{toast.info("ลบเทมเพลตจากระบบแล้ว แต่ล้างร่างในเครื่องไม่สำเร็จ");}
   toast.success("ลบเทมเพลตเดิมแล้ว เลือกแบบใหม่ได้เลย");
  }catch(cause){reportError(axios.isAxiosError(cause)&&cause.response?.status===409?"เทมเพลตมีการเปลี่ยนแปลง กรุณาปิดแล้วเปิดใหม่ก่อนลบ":"ลบเทมเพลตไม่สำเร็จ กรุณาลองใหม่");}
  finally{action.current=false;setBusy(false);}
 }
 async function confirm(){
  if(!candidate||(editingTemplate&&!ready)||(sampleEditable&&!sampleReady)||disabled||!loaded||action.current)return;
  action.current=true;setBusy(true);reportError("");
  try{
   const buffer=await latestTemplateBuffer();
   await validateCashbookTemplate(new Uint8Array(buffer),mode);
   const saved:DocxDraft={name:docxFileName(candidate.name),bytes:buffer,savedAt:Date.now()};
   await writeDocxDraft(`ai-word:${localKey}`,saved);
   const version=await writeWordDocument(user!,remoteKey,saved,remote?.version||"",viewAsUid);
   setRemote({...saved,version});setCandidate(undefined);setSampleEditable(false);setSampleChanged(false);setReady(false);setPanel("export");toast.success("ยืนยันและบันทึกเทมเพลตลงฐานข้อมูลแล้ว");
  }catch(cause){reportError(axios.isAxiosError(cause)&&cause.response?.status===409?"มีผู้แก้ไขเทมเพลตแล้ว กรุณาปิดและเปิดใหม่เพื่อโหลดรุ่นล่าสุด ร่างของคุณยังอยู่ในเครื่อง":axios.isAxiosError(cause)?(cause.response?.status===403?"ไม่มีสิทธิ์บันทึกเทมเพลต กรุณาตรวจแพ็กเกจและสิทธิ์บัญชี":cause.response?`บันทึกไม่สำเร็จ (HTTP ${cause.response.status}) กรุณาลองใหม่ ร่างยังอยู่ในเครื่อง`:"เชื่อมต่อระบบไม่ได้ กรุณาตรวจอินเทอร์เน็ต ร่างยังอยู่ในเครื่อง"):cause instanceof Error?`บันทึกไม่ได้: ${cause.message}`:"บันทึกเทมเพลตไม่สำเร็จ กรุณาลองใหม่");}
  finally{action.current=false;setBusy(false);}
 }
 const selectedEntry=entries.find(entry=>entry.id===selected)||entries[0];
 async function previewDocument(template=false){
  if(disabled||action.current)return;
  action.current=true;setBusy(true);reportError("");
  try{
   if(template&&(sampleChanged||sampleEditable)){
    const bytes=sampleEditable?new Uint8Array(await sampleEditor.current!.save(true)):sampleBytes!;
    setPreview({bytes,name:docxFileName(candidate!.name),template:true});
   }else if(template){
    if(!candidate||(editingTemplate&&!ready))throw new Error("เอกสารยังไม่พร้อม");
    const buffer=await latestTemplateBuffer();
    const latest=[...entries].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,mode==="single"?1:10);
    const filled=await fillCashbookTemplate(new Uint8Array(buffer),mode,latest,school,fiscalYear,period,balances,range);
    setPreview({bytes:filled,name:docxFileName(candidate.name),template:true});
   }else{
    if(!remote)throw new Error("กรุณาอัปโหลดต้นฉบับและยืนยันเทมเพลตก่อน");
    const source=mode==="single"?(selectedEntry?[selectedEntry]:[]):entries;
    const bytes=await fillCashbookTemplate(new Uint8Array(remote.bytes),mode,source,school,fiscalYear,period,balances,range);
    let exportHash=2166136261;for(const char of JSON.stringify({version:remote.version,mode,source,range,school,fiscalYear,balances:source.map(entry=>[entry.id,balances?.get(entry.id)])}))exportHash=Math.imul(exportHash^char.charCodeAt(0),16777619);
    setPreview({archiveDate:range?.end||source.map(entry=>entry.date).sort().at(-1),archivePeriod:period,scope:(exportHash>>>0).toString(16),bytes,name:docxFileName(`${remote.name.replace(/\.docx$/i,"")}_${mode==="single"?selectedEntry?.date:fiscalYear}`),template:false});
   }
  }catch(cause){reportError(cause instanceof Error?cause.message:"เปิด Preview ไม่สำเร็จ");}
  finally{action.current=false;setBusy(false);}
 }
 return <><ExportQuotaNotice kinds={["cashbook"]}/> 
  {panel&&<div className="min-w-0">
   <section aria-labelledby="cashbook-documents-title" className="flex w-full min-w-0 flex-col rounded-2xl border border-slate-200 bg-white text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
    <header className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 p-4 dark:border-slate-700">
     <div><h2 id="cashbook-documents-title" className="text-lg font-bold">{panel==="template"?"เทมเพลตเอกสารรายรับ–รายจ่าย":"ส่งออกเอกสารรายรับ–รายจ่าย"}</h2><p className="mt-1 text-xs text-slate-500">{school} · {candidate ? (mode==="register" ? "แก้ไขรายงานรวม" : "แก้ไขเอกสารรายรายการ") : panel==="template"?"1 อัปโหลดต้นฉบับ → 2 ตรวจ Word → 3 ยืนยันบันทึก":"ใช้เทมเพลตที่ยืนยันแล้ว เติมข้อมูลจริงโดยไม่เรียก AI ซ้ำ"}</p></div>
     <button type="button" aria-label="ปิดเอกสารรายรับรายจ่าย" disabled={busy} onClick={()=>void close()} className={`${button} shrink-0`}><span className="text-sm">กลับรายการทั้งหมด</span><X size={20}/></button>
    </header>
    <TemplateColumns active={!!candidate}>
     {!(panel==="template"&&(gallery||creatingNew))&&<div className="flex flex-wrap items-center gap-3"><label className="min-w-52 text-sm">รูปแบบเอกสาร<select aria-label="รูปแบบเอกสาร" className={`${input} mt-1`} value={mode} disabled={busy} onChange={event=>changeMode(event.target.value as CashbookTemplateMode)}><option value="register">รายงานรวมตามตัวกรอง</option><option value="single">เอกสารรายรายการ</option></select></label>
      {loaded&&remote&&<p className="text-xs text-emerald-600 dark:text-emerald-400">ยืนยันแล้ว {new Date(remote.savedAt).toLocaleString("th-TH")} · {remote.name}</p>}
      {loaded&&remote&&<button type="button" className={`${button} text-red-600 dark:text-red-300`} disabled={busy||disabled} onClick={()=>void removeTemplate()}>ลบเทมเพลตเดิม</button>}
     </div>}
     {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}
     {!loaded&&!error&&<TemplateGallerySkeleton/>}
     {panel==="template"?<>
      {gallery?(loaded?<>
       {user&&!demo&&loaded&&<TemplateLibrary key={`${identity}:library`} user={user} mode={mode} school={school} fiscalYear={fiscalYear} entries={entries} balances={balances} range={range||undefined} confirmed={remote} disabled={busy||disabled} onSelect={draft=>openDraft(draft)}/>}
       <div className="grid gap-3 sm:grid-cols-2">
        {remote&&<article className="rounded-xl border border-slate-200 p-5 dark:border-slate-700"><h4 className="font-semibold">แบบที่โรงเรียนนี้ใช้อยู่</h4><p className="mb-4 mt-1 break-words text-sm text-slate-500">{remote.name}</p><button type="button" className={button} disabled={busy||disabled} onClick={()=>openDraft(remote,true)}>เปิดแบบของโรงเรียนนี้</button></article>}
        <article className="rounded-xl border border-dashed border-slate-300 p-5 dark:border-slate-700"><h4 className="font-semibold">สร้างเทมเพลตใหม่</h4><p className="mb-4 mt-1 text-sm text-slate-500">อัปโหลดต้นฉบับ หรือออกแบบรูปแบบเพิ่มเติม</p><button type="button" className={button} disabled={busy||disabled} onClick={()=>{setCreatingNew(true);setGallery(false);}}>สร้างแบบใหม่</button></article>
       </div>
      </>:null):<>
      {!creatingNew&&<button type="button" className={`${button} justify-self-start`} disabled={busy} onClick={()=>{if(candidate&&!window.confirm("เปลี่ยนเทมเพลต? ร่างที่ยังไม่ยืนยันจะถูกปิด"))return;setCandidate(undefined);setGallery(true);}}>เปลี่ยนเทมเพลต</button>}
      <details key={candidate ? "editing" : "upload"} open={!candidate} className="rounded-xl border border-slate-200 dark:border-slate-700"><summary className="cursor-pointer px-3 py-2 text-sm font-semibold">{candidate ? "เปลี่ยนต้นฉบับและการตั้งค่าเทมเพลต" : "อัปโหลดเอกสารต้นฉบับ"}</summary>
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
       <label className="min-w-0 flex-1 text-sm">เอกสารต้นฉบับ (ไม่เกิน 8 MB)<input aria-label="เอกสารต้นฉบับ" type="file" accept=".pdf,.docx,.png,.jpg,.jpeg,.webp" disabled={busy||disabled} className={`${input} mt-1`} onChange={event=>{setFile(event.target.files?.[0]||null);reportError("");}}/></label>
       <button type="button" disabled={!file||busy||disabled||!aiAllowed} onClick={()=>void generate()} className={`${button} border-violet-600 bg-violet-600 text-white`}>{busy?<Loader2 size={16} className="animate-pulse"/>:<Sparkles size={16}/>}ให้ Gemini สร้างเทมเพลต</button>
       {reading&&<button type="button" onClick={()=>abort.current?.abort()} className={`${button} text-red-600`}>ยกเลิกการอ่าน</button>}
       {remote&&!candidate&&<button type="button" disabled={busy||disabled} onClick={()=>openDraft(remote,true)} className={button}>แก้ไขเทมเพลตที่ยืนยันแล้ว</button>}
       {local&&!candidate&&(!remote||local.savedAt>remote.savedAt)&&<button type="button" disabled={busy||disabled} onClick={()=>openDraft(local)} className={button}>กู้ร่างในเครื่อง</button>}
      </div>
      <p className="text-xs text-slate-500">ต้นฉบับจะส่งให้ Gemini อ่านโครงสร้าง AI จัดรูปแบบใกล้เคียงต้นฉบับ กรุณาตรวจตาราง ข้อความ และตำแหน่งก่อนยืนยัน เอกสารยังไม่ถูกบันทึกลงฐานข้อมูลจนกดปุ่มยืนยัน</p>
      {!aiAllowed&&<p className="text-sm text-amber-600">บัญชีนี้ยังไม่มีสิทธิ์ใช้ AI แต่สามารถใช้เทมเพลตที่ยืนยันไว้แล้วได้</p>}
      {candidate&&<>
       <label className="block text-sm">ชื่อเทมเพลต<input aria-label="ชื่อเทมเพลต" className={`${input} mt-1`} value={candidate.name} disabled={busy} onChange={event=>setCandidate({...candidate,name:event.target.value})}/></label>
       <details className="text-xs text-slate-500"><summary className="cursor-pointer">ช่องข้อมูลสำหรับเติมอัตโนมัติ</summary><p className="mt-2 break-words">{(mode==="register"?templateFields.filter(field=>["school","fiscalYear","period","startDate","endDate","count","totalIncome","totalExpense","netAmount","closingBalance"].includes(field)):templateFields).map(field=>`{{${field}}}`).join(" · ")}{mode==="register"&&" · แถวข้อมูลซ้ำใช้ {{item.description}}, {{item.income}}, {{item.expense}} และ {{item.date}}"}</p></details>
      </>}
      </details>
      {candidate&&<>
       <details className="rounded-xl border border-slate-200 dark:border-slate-700"><summary className="cursor-pointer px-3 py-2 text-sm font-semibold">ให้ AI ปรับปรุงเอกสาร</summary><div className="space-y-3 p-3"><label className="block text-sm">ต้องการปรับอะไร<textarea aria-label="สิ่งที่ต้องการปรับปรุง" value={improvement} onChange={event=>setImprovement(event.target.value)} disabled={busy} maxLength={2000} rows={2} className={`${input} mt-1`} placeholder="เช่น เพิ่มคอลัมน์ผู้รับเงิน ใช้ชื่อผู้รับจากรายการ หรือลบคอลัมน์ที่ไม่ต้องการ"/></label><label className="block text-sm">ข้อมูลเพิ่มเติมที่ต้องการใส่ (ถ้ามี)<textarea aria-label="ข้อมูลเพิ่มเติมสำหรับเอกสาร" value={extraInformation} onChange={event=>setExtraInformation(event.target.value)} disabled={busy} maxLength={2000} rows={2} className={`${input} mt-1`} placeholder="เช่น ชื่อผู้ตรวจสอบ ตำแหน่ง หรือข้อความท้ายเอกสาร"/></label><p className="text-xs text-slate-500">AI จะได้รับเทมเพลตและข้อความที่กรอกในกล่องนี้ ข้อมูลรับ–จ่ายจะเติมจากระบบในเครื่อง หากไม่มีข้อมูลที่ตรงกันจะเว้นช่องไว้ให้กรอกในโหมดแก้ไขขั้นสูง</p><button type="button" className={`${button} bg-violet-600 text-white`} disabled={!improvement.trim()||busy||disabled||!aiAllowed} onClick={()=>void generate(true)}><Sparkles size={16}/>ปรับปรุงและแสดงตัวอย่าง</button></div></details>
       <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-slate-500">{editingTemplate?"แก้ไขรูปแบบขั้นสูง":"ตัวอย่างข้อมูลล่าสุด · สูงสุด 10 รายการ · ยังไม่บันทึกลงระบบ"}</p><button type="button" className={button} disabled={busy} onClick={()=>{if(editingTemplate)void showSample();else{setSampleChanged(false);setSampleEditable(false);setEditingTemplate(true);}}}>{editingTemplate?"ดูตัวอย่างข้อมูลล่าสุด":"แก้ไขรูปแบบขั้นสูง"}</button></div>

       {sampleEditable&&<p className="text-sm text-blue-600 dark:text-blue-300">แก้ข้อความได้เลย แล้วกด “ยืนยันและบันทึกเทมเพลต” ด้านขวา</p>}
       <div className="cashbook-template-canvas min-w-0">
       {!editingTemplate?<>{sampleError?<p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{sampleError}</p>:sampleBytes?<Suspense fallback={<DocumentSkeleton label="กำลังแสดงตัวอย่าง…"/>}><div aria-label="ตัวอย่างเอกสารจากข้อมูลล่าสุด"><Editor source={sourceForName(candidate.name)} initialBytes={sampleBytes} storageKey={`cashbook-output:${identity}:${sampleScope}`} restoreDraft={true} readOnly={readOnly} locked={busy} onReadyChange={setSampleReady} ref={sampleEditor}/></div></Suspense>:<DocumentSkeleton label="กำลังเติมข้อมูลล่าสุด…"/>}</>:<div className="[&_.word-editor-frame]:h-[max(480px,calc(100dvh-230px))]">
       <Suspense fallback={<DocumentSkeleton label="กำลังเปิด Word…"/>}><Editor key={candidate.generation} source={candidate.source} initialBytes={candidate.bytes} storageKey={localKey} restoreDraft={false} readOnly={readOnly} locked={busy} onReadyChange={setReady} ref={editor}/></Suspense>
       </div>}
       </div>
       <div className="cashbook-template-save sticky bottom-0 z-10 flex flex-wrap justify-end gap-2 [&>button]:w-full border-t border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">{error&&<p role="note" className="w-full text-sm text-red-600 dark:text-red-300">{error}</p>}<button type="button" disabled={(editingTemplate&&!ready)||(sampleEditable&&!sampleReady)||busy||disabled||!loaded} onClick={()=>void confirm()} className={`${button} border-blue-600 bg-blue-600 text-white`}>{busy?<Loader2 size={16} className="animate-pulse"/>:null}ยืนยันและบันทึกเทมเพลต</button></div>
      </>}
      </>}
     </>:loaded&&<>
      <div className="grid gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700 sm:grid-cols-2 lg:grid-cols-3">
       <label className="text-sm">ช่วงวันที่<select aria-label="ช่วงวันที่ส่งออก" value={dateMode} onChange={event=>setDateMode(event.target.value as DocumentDateMode)} disabled={busy} className={`${input} mt-1`}><option value="all">วันที่ทั้งหมด</option><option value="month">เฉพาะเดือน</option><option value="range">วันที่เริ่มต้น–สิ้นสุด</option></select></label>
       {dateMode==="month"&&<label className="text-sm">เดือน<select aria-label="เดือนที่ส่งออก" value={month} onChange={event=>setMonth(event.target.value)} disabled={busy} className={`${input} mt-1`}>{months.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select></label>}
       {dateMode==="range"&&<div className="grid grid-cols-2 gap-2 sm:col-span-2"><div className="text-sm">วันที่เริ่มต้น<ThaiDatePicker value={startDate} onChange={setStartDate}/></div><div className="text-sm">วันที่สิ้นสุด<ThaiDatePicker value={endDate} onChange={setEndDate}/></div></div>}
       <label className="text-sm">เรียงรายการ<select aria-label="เรียงรายการส่งออก" value={sortOrder} onChange={event=>setSortOrder(event.target.value as "newest"|"oldest")} disabled={busy} className={`${input} mt-1`}><option value="newest">ล่าสุดก่อน</option><option value="oldest">เก่าก่อน</option></select></label>
       <label className="text-sm">ประเภทเงิน<select aria-label="ประเภทเงินที่ส่งออก" value={fund} onChange={event=>setFund(event.target.value)} disabled={busy} className={`${input} mt-1`}><option value="">ทุกประเภทเงิน</option>{fundOptions.map(name=><option key={name} value={name}>{name}</option>)}</select></label>
      </div>
      {filterError&&<p role="alert" className="text-sm text-red-600">{filterError}</p>}
      {!filterError&&!entries.length&&<p role="status" className="text-sm text-amber-700">ไม่พบรายการตามตัวกรองที่เลือก</p>}

      {!remote?<div className="rounded-xl border border-dashed border-slate-300 p-6 text-center dark:border-slate-700"><p>ยังไม่มีเทมเพลตของรูปแบบนี้</p><button type="button" onClick={()=>setPanel("template")} className={`${button} mt-3`}>อัปโหลดต้นฉบับและสร้างเทมเพลต</button></div>:<>
       {mode==="single"?<label className="block text-sm">เลือกรายการ<select aria-label="เลือกรายการเอกสาร" value={selectedEntry?.id||""} onChange={event=>setSelected(event.target.value)} className={`${input} mt-1`}>{entries.map(entry=><option key={entry.id} value={entry.id}>{entry.date} · {entry.documentNo||"ไม่มีเลขที่"} · {entry.description}</option>)}</select></label>:<p className="rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800">{period} · {entries.length} รายการตามตัวกรองปัจจุบัน</p>}
       <div className="flex flex-wrap justify-end gap-2"><button type="button" disabled={busy||disabled} onClick={()=>{setPanel("template");if(remote)openDraft(remote,true);}} className={button}>จัดการเทมเพลต</button><button type="button" disabled={busy||disabled||!entries.length} onClick={()=>void previewDocument()} className={`${button} border-blue-600 bg-blue-600 text-white`}>{busy?<Loader2 size={16} className="animate-pulse"/>:<Eye size={16}/>}Preview / PDF / Word</button></div>
      </>}
     </>}
    </TemplateColumns>
   </section>
  </div>}
  {preview&&<Suspense fallback={<DocumentSkeleton label="กำลังเปิด Preview…"/>}><Preview quotaKinds={["cashbook"]} beforeExport={format=>quota.consume("cashbook",format)} onExport={preview.template?undefined:async(format,bytes)=>{
    if(!user)return;
    const {archiveCashbookExport}=await import("../../exports/const/cashbookExportArchive");
    const result=await archiveCashbookExport({user,viewAsUid,school,date:preview.archiveDate||"",period:preview.archivePeriod||period,name:preview.name,format,bytes});
    if(result.localOnly)toast.info("เก็บประวัติส่งออกไว้ในเครื่องแล้ว แต่ยังส่งฉบับขึ้นระบบไม่สำเร็จ");
   }} editable draftKey={`cashbook-export:${identity}:${preview.scope||"temporary"}`} bytes={preview.bytes} name={preview.name} readOnly={readOnly} sourceNote={preview.template?"ร่างเทมเพลต ยังไม่บันทึกลงฐานข้อมูล":`ใช้เทมเพลตที่ยืนยันแล้ว · ${period}`} onClose={()=>setPreview(undefined)}/></Suspense>}
 </>;
}
