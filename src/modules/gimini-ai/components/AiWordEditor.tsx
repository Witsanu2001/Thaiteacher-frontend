import {DocumentSkeleton} from "../../../shared/components/LoadingSkeleton";
import "@docx-editor.dev/core/styles/editor.css";
import {forwardRef,useCallback,useEffect,useImperativeHandle,useLayoutEffect,useRef,useState} from "react";
import {DocxEditor,LocaleProvider,type DocxEditorRef} from "@docx-editor.dev/react";
import {customFonts} from "@docx-editor.dev/core/editor";
import WordRibbon from "../../report-form/components/WordRibbon";
import {readDocxDraft,writeDocxDraft,type DocxDraft} from "../../report-form/const/docxDraft";
import {wordLocale} from "../../report-form/const/wordLocale";
import {buildAiDocument} from "../const/buildAiDocument";
import {aiDocumentName,type AiDocument} from "../const/aiDocument";
import {toast} from "../../../shared/funtion/toastStore";

const fonts=customFonts({sources:[
 {family:"TH Sarabun PSK",url:"/fonts/THSarabun.ttf",weight:400,style:"normal"},
 {family:"TH Sarabun PSK",url:"/fonts/THSarabun%20Bold.ttf",weight:700,style:"normal"},
]});
type NativeDraft=DocxDraft & {aiSource:string};
export type AiWordEditorHandle={save:(requireLocal?:boolean)=>Promise<ArrayBuffer>};
type Props={source:AiDocument;initialBytes?:Uint8Array;storageKey?:string;restoreDraft:boolean;readOnly:boolean;locked:boolean;onReadyChange:(ready:boolean)=>void};

// AI's structured response is used only to create a new document. After that,
// the editor's actual DOCX bytes are authoritative for draft, preview and export.
export default forwardRef<AiWordEditorHandle,Props>(function AiWordEditor({source,initialBytes,storageKey,restoreDraft,readOnly,locked,onReadyChange},ref){
 const native=useRef<Pick<DocxEditorRef,"save"|"exec">|null>(null);
 const [bytes,setBytes]=useState<Uint8Array>();
 const [error,setError]=useState("");
 const [savedAt,setSavedAt]=useState<number>();
 const [guides,setGuides]=useState(false);
 const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const queue=useRef<Promise<unknown>>(Promise.resolve());
 const alive=useRef(true);
 const warned=useRef(false);
 const sourceKey=JSON.stringify(source);
 // Native DOCX content has its own identity; a freshly allocated title object
 // or a filename change must not reload the document while the user types.
 const documentSourceKey=initialBytes?"native-docx":sourceKey;
 const key=storageKey?`ai-word:${storageKey}`:undefined;
 const persist=useCallback(async(buffer:ArrayBuffer)=>{
  if(!key||readOnly)return;
  const draft:NativeDraft={name:aiDocumentName(source.title),bytes:buffer,savedAt:Date.now(),aiSource:documentSourceKey};
  await writeDocxDraft(key,draft);
  if(alive.current){setSavedAt(draft.savedAt);setError("");}
 },[key,readOnly,source.title,documentSourceKey]);
 const save=useCallback((requireLocal=false)=>{
  clearTimeout(timer.current);
  timer.current=undefined;
  const snapshot=queue.current.catch(()=>undefined).then(async()=>{
   const buffer=await native.current?.save();
   if(!buffer)throw new Error("เอกสาร Word ยังไม่พร้อม กรุณารอสักครู่");
   try{await persist(buffer);}catch{
    const message="เก็บร่าง Word ในเครื่องไม่สำเร็จ กรุณาดาวน์โหลด Word เพื่อเก็บการแก้ไข";
    if(alive.current)setError(message);
    if(!warned.current){warned.current=true;toast.error(message);}
    if(requireLocal)throw new Error(message);
   }
   return buffer;
  });
  queue.current=snapshot;
  return snapshot;
 },[persist]);
 useImperativeHandle(ref,()=>({save}),[save]);
 useEffect(()=>{
  let active=true;
  void(async()=>{
   if(key&&restoreDraft){
    try{const saved=await readDocxDraft(key) as NativeDraft|undefined;
     if(saved?.aiSource===documentSourceKey&&saved.bytes?.byteLength){if(active){setBytes(new Uint8Array(saved.bytes));setSavedAt(saved.savedAt);}return;}
    }catch{if(active)setError("เปิดร่าง Word ในเครื่องไม่ได้ กำลังเปิดจากร่างต้นฉบับ");}
   }
   const next=initialBytes || await buildAiDocument(JSON.parse(documentSourceKey) as AiDocument);if(active)setBytes(next);
  })().catch(reason=>{if(active)setError(reason instanceof Error?reason.message:"เปิดเอกสาร Word ไม่สำเร็จ");});
  return()=>{active=false;};
 },[key,restoreDraft,documentSourceKey,initialBytes]);
 useLayoutEffect(()=>{
  alive.current=true;
  return()=>{
   alive.current=false;
   const pendingEdit=timer.current!==undefined;
   clearTimeout(timer.current);
   // Capture before the child disposes its editor, then serialize the final local
   // write behind older saves. Never send document drafts to the server here.
   if(pendingEdit&&native.current&&key&&!readOnly){
    const pending=native.current.save().catch(()=>null);
    queue.current=queue.current.catch(()=>undefined).then(async()=>{const buffer=await pending;if(!buffer)throw new Error("Document capture failed");await persist(buffer);}).catch(()=>toast.error("เก็บร่าง Word ล่าสุดไม่สำเร็จ"));
   }
  };
 },[key,readOnly,persist]);
 return <section data-guides={guides} className="docx-workspace min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-slate-900">
  {error&&<p role="alert" className="bg-amber-50 px-4 py-3 text-sm text-amber-900">{error}</p>}
  {!bytes?<DocumentSkeleton label="กำลังเปิดเอกสาร Word…"/>:<LocaleProvider i18n={wordLocale}><DocxEditor.Root
   document={bytes} fonts={fonts} locale="th-TH" colorMode="light" mode={readOnly||locked?"view":"edit"}
   onReady={instance=>{native.current={save:()=>instance.save(),exec:(command,options)=>instance.exec(command,options)};onReadyChange(true);if(!readOnly&&key)void save().catch(()=>undefined);}}
   onChange={change=>{if(change.source||readOnly||locked||!native.current)return;clearTimeout(timer.current);timer.current=setTimeout(()=>{timer.current=undefined;void save().catch(()=>toast.error("เก็บร่าง Word ไม่สำเร็จ"));},1200);}}
  ><div className="word-editor-frame flex h-[max(380px,calc(94dvh-260px))] min-h-0 flex-col" onKeyDownCapture={event=>{
   if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="s"){event.preventDefault();if(!readOnly&&!locked)void save(true).catch(()=>undefined);}
  }}>
   <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 text-xs text-slate-500"><span className="truncate">{aiDocumentName(source.title)}</span><span>{readOnly?"อ่านอย่างเดียว":savedAt?`เก็บร่างในเครื่อง ${new Date(savedAt).toLocaleTimeString("th-TH")}`:"เก็บร่างอัตโนมัติเฉพาะในเครื่อง"}</span></div>
   <WordRibbon rulers={guides} onRulersChange={setGuides} readOnly={readOnly||locked}/>
   {guides&&<DocxEditor.HorizontalRuler unit="cm"/>}
   <DocxEditor.Viewport className="min-h-0 flex-1"><DocxEditor.Loading/><DocxEditor.Content/>{guides&&<DocxEditor.VerticalRuler unit="cm"/>}<DocxEditor.HeaderFooterChrome/></DocxEditor.Viewport>
   <DocxEditor.ContextMenu/><DocxEditor.HyperLink/>
   <DocxEditor.OpenFailure title="เปิดเอกสาร Word ไม่สำเร็จ" message="ร่างเดิมยังเก็บไว้ในเครื่อง กรุณาปิดแล้วเปิดใหม่" closeLabel="ปิด"/>
  </div></DocxEditor.Root></LocaleProvider>}
 </section>;
});
