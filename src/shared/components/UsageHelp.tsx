import {useEffect,useRef,useState,type FormEvent} from "react";
import {createPortal} from "react-dom";
import {Link,useLocation,useNavigate} from "react-router-dom";
import {Info,X,Send,BookOpen,Play} from "lucide-react";
import type {User} from "firebase/auth";
import {askUsageHelp,type HelpMessage} from "../../config/services/help.service";
import {helpPaths,helpPathAllowed,helpStep,launchHelpTour} from "../const/helpContent";
import {pageTours} from "../const/tourContent";
import {LoadingSkeleton} from "./LoadingSkeleton";
type Message=HelpMessage&{action?:{path:string;step:number}};
export default function UsageHelp({user,aiAllowed=false,admin=false,allowFinance=true,canTour=true}:{user?:User;aiAllowed?:boolean;admin?:boolean;allowFinance?:boolean;canTour?:boolean}){
 const location=useLocation(),navigate=useNavigate();
 const paths=helpPaths(admin,allowFinance);
 const defaultPath=helpPathAllowed(location.pathname,admin,allowFinance)?location.pathname:paths[0];
 const [open,setOpen]=useState(false),[tourActive,setTourActive]=useState(false);
 const [context,setContext]=useState(defaultPath),[focus,setFocus]=useState(0),[draft,setDraft]=useState("");
 const [messages,setMessages]=useState<Message[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const controller=useRef<AbortController|null>(null),end=useRef<HTMLDivElement>(null),button=useRef<HTMLButtonElement>(null);
 const topic=pageTours[context];
 useEffect(()=>{
  controller.current?.abort();controller.current=null;
  const timer=window.setTimeout(()=>{setContext(defaultPath);setFocus(0);setMessages([]);setDraft("");setError("");setBusy(false);},0);
  return()=>{window.clearTimeout(timer);controller.current?.abort();};
 },[location.pathname,defaultPath]);
 useEffect(()=>{
  const show=(event:Event)=>{
   const detail=(event as CustomEvent<{path?:string;step?:number;question?:string}>).detail;
   const path=detail?.path&&helpPathAllowed(detail.path,admin,allowFinance)?detail.path:defaultPath;
   controller.current?.abort();controller.current=null;setBusy(false);setContext(path);setFocus(detail?.step?helpStep(path,detail.step):0);
   setMessages([]);setError("");setDraft(detail?.question||"");setOpen(true);
  };
  const active=(event:Event)=>{const value=Boolean((event as CustomEvent).detail?.active);setTourActive(value);if(value)setOpen(false);};
  window.addEventListener("thaiteacher:open-help",show);window.addEventListener("thaiteacher:tour-active",active);
  return()=>{window.removeEventListener("thaiteacher:open-help",show);window.removeEventListener("thaiteacher:tour-active",active);};
 },[admin,allowFinance,defaultPath]);
 useEffect(()=>{end.current?.scrollIntoView({block:"nearest"});},[messages,busy]);
 function close(){controller.current?.abort();controller.current=null;setBusy(false);setOpen(false);button.current?.focus();}
 function tour(path:string,step:number){if(!canTour||!helpPathAllowed(path,admin,allowFinance))return;controller.current?.abort();controller.current=null;setBusy(false);setOpen(false);window.setTimeout(()=>launchHelpTour(navigate,location.pathname,path,step),0);}
 async function send(event:FormEvent){
  event.preventDefault();const text=draft.trim();if(!text||busy||!user||!aiAllowed||!topic)return;
  const request=new AbortController();controller.current=request;const path=context,step=focus;
  const history=messages.map(({role,text})=>({role,text}));
  setMessages(items=>[...items,{role:"user",text}]);setDraft("");setBusy(true);setError("");
  const timer=window.setTimeout(()=>request.abort(),55000);
  try{
   const reply=await askUsageHelp(user,path,step,text,history,request.signal);if(request.signal.aborted)return;
   const actionPath=helpPathAllowed(reply.tourPath,admin,allowFinance)?reply.tourPath:path;
   const actionStep=helpStep(actionPath,reply.tourStep,step||1);
   setMessages(items=>[...items,{role:"assistant",text:reply.reply,action:{path:actionPath,step:actionStep}}]);
  }catch(reason){if(controller.current===request&&!request.signal.aborted){setError(reason instanceof Error?reason.message:"ถาม AI ไม่สำเร็จ");setDraft(text);}else if(controller.current===request&&request.signal.aborted)setError("คำขอใช้เวลานาน กรุณาลองใหม่");}
  finally{window.clearTimeout(timer);if(controller.current===request){setBusy(false);controller.current=null;}}
 }
 if(!topic)return null;
 const panel=<>
  {!tourActive&&<button ref={button} type="button" aria-label="คู่มือและถามวิธีใช้งาน" aria-expanded={open} onClick={()=>open?close():setOpen(true)} className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-[110] grid size-12 place-items-center rounded-full text-blue-700 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:text-blue-300 dark:hover:text-blue-200 print:hidden"><Info size={32}/></button>}
  {open&&!tourActive&&<section role="dialog" aria-modal="false" aria-labelledby="usage-help-title" onKeyDown={event=>{if(event.key==="Escape"){event.stopPropagation();close();}}} className="fixed bottom-20 right-4 z-[110] flex max-h-[calc(100dvh-7rem)] w-[calc(100vw-2rem)] max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 print:hidden">
   <header className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 p-4 dark:border-slate-700"><div><h2 id="usage-help-title" className="font-bold">ถามวิธีใช้งาน</h2><p className="mt-1 text-xs text-slate-500">{topic.name}{focus?` · ขั้นตอนที่ ${focus}`:""}</p></div><button type="button" aria-label="ปิดตัวช่วยใช้งาน" onClick={close}><X size={21}/></button></header>
   <div className="min-h-0 overflow-y-auto p-4">
    <p className="text-sm text-slate-500">สงสัยจุดไหนถามได้เลย เช่น “ขั้นตอนที่ 4 ทำอย่างไร” แล้วกดพาไปดูเฉพาะขั้นตอนนั้นได้</p>
    <label className="mt-3 block text-xs font-semibold">จุดที่สงสัย<select aria-label="จุดที่สงสัย" value={focus} onChange={event=>setFocus(Number(event.target.value))} disabled={busy} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm dark:border-slate-700 dark:bg-slate-800"><option value={0}>ทั้งหน้านี้</option>{topic.steps.map((step,index)=><option key={index} value={index+1}>{index+1}. {step.title}</option>)}</select></label>
    {focus>0&&<p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-800">{topic.steps[focus-1]?.description}</p>}
    {!messages.length&&<button type="button" disabled={!canTour} onClick={()=>tour(context,focus||1)} className="mt-3 inline-flex items-center gap-1 rounded-lg border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-700 disabled:opacity-40 dark:border-blue-800 dark:text-blue-300"><Play size={15}/>พาไป{focus?`ขั้นตอนที่ ${focus}`:"ดูหน้านี้"}</button>}
    <div aria-live="polite" className="mt-4 space-y-3">{messages.map((message,index)=><article key={index} className={`rounded-xl p-3 text-sm ${message.role==="user"?"ml-6 bg-blue-50 dark:bg-blue-950":"mr-2 bg-slate-50 dark:bg-slate-800"}`}><b className="mb-1 block text-xs text-slate-500">{message.role==="user"?"คุณ":"ผู้ช่วยสอนใช้งาน"}</b><p className="whitespace-pre-wrap break-words">{message.text}</p>{message.action&&<button type="button" disabled={!canTour} onClick={()=>tour(message.action!.path,message.action!.step)} className="mt-3 rounded-lg bg-blue-700 px-3 py-2 font-semibold text-white disabled:opacity-40">พาไปขั้นตอนที่ {message.action.step} · {pageTours[message.action.path].name}</button>}</article>)}</div>
    {busy&&<div role="status" aria-label="AI กำลังอธิบายขั้นตอน…" className="mt-3 space-y-2"><LoadingSkeleton className="block h-3 w-4/5 rounded"/><LoadingSkeleton className="block h-3 w-3/5 rounded"/></div>}
    {error&&<p role="alert" className="mt-3 text-sm text-rose-700 dark:text-rose-300">{error}</p>}
    <div ref={end}/>
   </div>
   <footer className="shrink-0 border-t border-slate-200 p-3 dark:border-slate-700">
    {aiAllowed&&user?<form onSubmit={event=>void send(event)} className="flex items-end gap-2"><textarea aria-label="ถามเกี่ยวกับการใช้งาน" value={draft} onChange={event=>setDraft(event.target.value)} disabled={busy} rows={2} maxLength={2000} placeholder="เช่น ขั้นตอนที่ 4 ยังไม่เข้าใจ" className="min-w-0 flex-1 resize-none rounded-xl border border-slate-300 bg-transparent p-2 text-sm dark:border-slate-700"/><button type="submit" aria-label="ส่งคำถามวิธีใช้งาน" disabled={busy||!draft.trim()} className="rounded-xl bg-blue-700 p-3 text-white disabled:opacity-40"><Send size={18}/></button></form>:<p className="text-xs text-slate-500">เปิดคู่มือและพาไปดูขั้นตอนได้ แชท AI สำหรับบัญชีที่มีสิทธิ์ AI</p>}
    <Link to="/guide" onClick={close} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-300"><BookOpen size={14}/>คู่มือการใช้งานทั้งหมด</Link>
   </footer>
  </section>}
 </>;
 return createPortal(panel,document.body);
}
