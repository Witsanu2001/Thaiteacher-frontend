/* eslint-disable @typescript-eslint/no-unused-expressions */
import {DocumentSkeleton} from "../../../shared/components/LoadingSkeleton";
import "@docx-editor.dev/core/styles/editor.css";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DocxEditor } from "@docx-editor.dev/react";
import { Download, FileText,  Printer, X } from "lucide-react";
import { customFonts } from "@docx-editor.dev/core/editor";
import { DOCX_MIME, docxFileName } from "../const/docxDraft";
import {toast} from "../../../shared/funtion/toastStore";
import { reportPrintGeometry } from "../../../shared/funtion/reportPrintGeometry";

const fonts = customFonts({ sources: [
  {family: "TH Sarabun PSK", url: "/fonts/THSarabun.ttf", weight: 400, style: "normal"},
  {family: "TH Sarabun PSK", url: "/fonts/THSarabun%20Bold.ttf", weight: 700, style: "normal"},
] });
import type {AiWordEditorHandle} from "../../gimini-ai/components/AiWordEditor";
const EditableDocument=lazy(()=>import("../../gimini-ai/components/AiWordEditor"));
type Page = { image: string; width: number; height: number };
export default function WordPreviewModal({bytes, name, readOnly, onClose, sourceNote, editable=false, draftKey, onExport}: {bytes: Uint8Array; name: string; readOnly: boolean; onClose: () => void; sourceNote?: string;editable?:boolean;draftKey?:string;onExport?:(format:"PDF"|"Word"|"Print",bytes:Uint8Array)=>void|Promise<void>}) {
  const canEdit=editable&&!readOnly;
  const editor=useRef<AiWordEditorHandle>(null);
  const [editorReady,setEditorReady]=useState(false);
  const [renderBytes,setRenderBytes]=useState(bytes);
  const [renderRevision,setRenderRevision]=useState(0);
  const capturedBytes=useRef(bytes);
  const captureReady=useRef<((pages?:Page[],error?:unknown)=>void)|null>(null);
  const source=useMemo(()=>({title:name.replace(/\.docx$/i,""),blocks:[{kind:"paragraph" as const,text:"",rows:[]}]}),[name]);
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  const capturing = useRef(false);
  const [pages, setPages] = useState<Page[]>([]);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [loaded, setLoaded] = useState(0);
  useEffect(() => {
    alive.current = true;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const locked: {element: HTMLElement; overflow: string}[] = [];
    for (let element = document.getElementById("report-panel-word")?.parentElement; element && element !== document.body; element = element.parentElement) {
      if (/(auto|scroll)/.test(getComputedStyle(element).overflowY)) {
        locked.push({element, overflow:element.style.overflow});
        element.style.overflow = "hidden";
      }
    }
    dialog.current?.showModal();
    return () => { alive.current = false;captureReady.current?.();captureReady.current=null; document.body.style.overflow = previous; locked.forEach(({element,overflow}) => {element.style.overflow = overflow;}); };
  }, []);
  const capture = async () => {
    if (capturing.current) return;
    capturing.current = true;
    try {
      await document.fonts.ready;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const dimensions=(page:HTMLElement)=>({width:page.offsetWidth||parseFloat(page.style.width)||Number(page.getAttribute("width"))||page.getBoundingClientRect().width,height:page.offsetHeight||parseFloat(page.style.height)||Number(page.getAttribute("height"))||page.getBoundingClientRect().height});
      let elements = Array.from(stage.current?.querySelectorAll<HTMLElement>(".docx-page") || []);
      // The model-ready event can precede the paginated DOM on a newly mounted snapshot.
      for(let attempt=0;attempt<100&&alive.current&&(!elements.length||elements.some(page=>!dimensions(page).width||!dimensions(page).height));attempt++){
        await new Promise(resolve=>setTimeout(resolve,50));
        elements=Array.from(stage.current?.querySelectorAll<HTMLElement>(".docx-page")||[]);
      }
      if (!elements.length) throw new Error("ยังไม่พบหน้ากระดาษ กรุณาปิดแล้วเปิด Preview ใหม่");
      const { toPng } = await import("html-to-image");
      const result: Page[] = [];
      for (const page of elements) {
        if (!alive.current) return;
        const {width,height}=dimensions(page);
        if (!width || !height) throw new Error("ขนาดหน้ากระดาษไม่ถูกต้อง");
        const image = await toPng(page, {pixelRatio: 2, backgroundColor: "#ffffff", width, height,
          style: {transform: "none", margin: "0", boxShadow: "none"},
          filter: node => !(node instanceof Element && (node.classList.contains("docx-editor-one-surface__caret") || node.classList.contains("docx-table-select-handle"))) });
        result.push({image, width, height});
      }
      if (alive.current){setPages(result);setLoaded(0);captureReady.current?.(result);captureReady.current=null;}
    } catch (reason) { if (alive.current) setError(reason instanceof Error ? reason.message : "สร้างตัวอย่างเอกสารไม่สำเร็จ");captureReady.current?.(undefined,reason);captureReady.current=null; }
    finally{capturing.current=false;}
  };
  const latestBytes=async()=>canEdit?new Uint8Array(await editor.current!.save()):bytes;
  const preparePages=async()=>{
    if(!canEdit)return pages;
    const current=await latestBytes();capturedBytes.current=current;
    return new Promise<Page[]>((resolve,reject)=>{
      const timer=setTimeout(()=>{captureReady.current=null;reject(new Error("เตรียมหน้ากระดาษใช้เวลานาน กรุณาลองใหม่"));},30000);
      captureReady.current=(result,reason)=>{clearTimeout(timer);result?.length?resolve(result):reject(reason instanceof Error?reason:new Error("เตรียมเอกสารที่แก้ไม่สำเร็จ"));};
      setRenderBytes(current);setRenderRevision(value=>value+1);
    });
  };
  const recordExport=async(format:"PDF"|"Word"|"Print",snapshot:Uint8Array)=>{
    if(!onExport)return;
    try{await onExport(format,new Uint8Array(snapshot));}catch{toast.error("ส่งออกแล้ว แต่บันทึกประวัติในส่งออกทะเบียนไม่สำเร็จ กรุณาตรวจการเชื่อมต่อหรือพื้นที่ในเครื่อง");}
  };
  const downloadWord = async () => {
    setExporting(true);setError("");
    try{
    const current=await latestBytes();
    const url = URL.createObjectURL(new Blob([new Uint8Array(current)], {type: DOCX_MIME}));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = docxFileName(name); anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    await recordExport("Word",current);
    }catch{setError("ดาวน์โหลด Word ที่แก้ไม่สำเร็จ กรุณาลองใหม่");}finally{setExporting(false);}
  };
  const downloadPdf = async () => {
    setExporting(true); setError("");
    try {
      const { jsPDF } = await import("jspdf");
      const outputPages=await preparePages();
      const first = outputPages[0];
      const pdf = new jsPDF({unit:"pt", format:[first.width * .75, first.height * .75], orientation:first.width > first.height ? "landscape" : "portrait", compress:true});
      outputPages.forEach((page,index) => {
        const width = page.width * .75, height = page.height * .75;
        if (index) pdf.addPage([width,height], width > height ? "landscape" : "portrait");
        pdf.addImage(page.image,"PNG",0,0,width,height);
      });
      pdf.save(docxFileName(name).replace(/\.docx$/i,".pdf"));
      await recordExport("PDF",capturedBytes.current);
    } catch (reason) { setError(reason instanceof Error?`บันทึก PDF ไม่สำเร็จ: ${reason.message}`:"บันทึก PDF ไม่สำเร็จ กรุณาลองอีกครั้ง"); }
    finally { setExporting(false); }
  };
  const printDocument=async()=>{
    setExporting(true);setError("");
    try{
      if(canEdit)await preparePages();
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      await Promise.all(Array.from(document.querySelectorAll<HTMLImageElement>("[data-report-print-only] img")).map(image=>image.decode()));
      window.print();
      await recordExport("Print",capturedBytes.current);
    }catch{setError("เตรียมเอกสารที่แก้สำหรับพิมพ์ไม่สำเร็จ กรุณาลองใหม่");}finally{setExporting(false);}
  };
  const closePreview=async()=>{
    if(canEdit&&editorReady){try{await editor.current!.save(true);}catch{setError("เก็บร่างในเครื่องไม่สำเร็จ กรุณาดาวน์โหลด Word ก่อนปิด");return;}}
    onClose();
  };
  const action = "inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 disabled:opacity-40";
  return createPortal(<><dialog ref={dialog} className="word-preview-modal" aria-labelledby="word-preview-title" onCancel={event => {event.preventDefault(); void closePreview();}}>
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white p-3 print:hidden">
      <div><h2 id="word-preview-title" className="font-bold text-slate-900">ตัวอย่างเอกสาร Word</h2><p className="max-w-sm truncate text-xs text-slate-500">{name} · {canEdit?"แก้ข้อความได้เลย · ส่งออกฉบับที่แก้ล่าสุด":pages.length ? `${pages.length} หน้า` : "กำลังเตรียมหน้ากระดาษ…"}</p>{sourceNote && <p className="mt-1 max-w-xl text-xs text-slate-500">{sourceNote}</p>}</div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={action} disabled={readOnly || (canEdit?!editorReady:!pages.length) || exporting} onClick={() => void downloadPdf()}><FileText size={17}/> PDF</button>
        <button type="button" className={action} disabled={readOnly || (canEdit?!editorReady:!pages.length || loaded < pages.length) || exporting} onClick={() => void printDocument()}><Printer size={17}/> พิมพ์</button>
        <button type="button" className={action} disabled={readOnly || (canEdit&&!editorReady) || exporting} onClick={() => void downloadWord()}><Download size={17}/> Word</button>
        <button type="button" className={action} aria-label="ปิดตัวอย่าง Word" onClick={()=>void closePreview()}><X size={18}/></button>
      </div>
    </header>
    <div className="min-h-0 flex-1 overflow-auto bg-slate-100 p-4 print:overflow-visible print:p-0">
      {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700 print:hidden">{error}</p>}
      {!canEdit && !pages.length && !error && <DocumentSkeleton label="กำลังสร้างตัวอย่างเอกสาร"/>}
      {canEdit?<div className="word-preview-editable"><Suspense fallback={<DocumentSkeleton label="กำลังเปิดเอกสารสำหรับแก้ไข…"/>}><EditableDocument source={source} initialBytes={bytes} storageKey={draftKey} restoreDraft={!!draftKey} readOnly={readOnly} locked={exporting} onReadyChange={setEditorReady} ref={editor}/></Suspense></div>:<div data-report-print-pages className="space-y-4 print:space-y-0">{pages.map((page,index) => <img key={index} data-report-print-page={index} src={page.image} alt={`เอกสาร Word หน้าที่ ${index+1}`} onLoad={event => {const image=event.currentTarget;void image.decode().then(()=>{if(alive.current&&image.isConnected)setLoaded(value=>value+1);}).catch(()=>setError("เตรียมภาพสำหรับพิมพ์ไม่สำเร็จ กรุณาเปิด Preview อีกครั้ง"));}} className="mx-auto block h-auto max-w-full bg-white shadow print:shadow-none" style={{width:page.width}} />)}</div>}
    </div>
    {(!canEdit||renderRevision>0)&&<div ref={stage} aria-hidden="true" className="word-preview-render-stage"><DocxEditor key={renderRevision} document={renderBytes} fonts={fonts} mode="view" chrome={false} zoom={1} zoomMode={{type:"fixed"}} onReady={() => void capture()}/></div>}
  </dialog><div data-report-print-root data-report-print-only>
    <style>{reportPrintGeometry(pages.map(page => ({widthPt:page.width * .75, heightPt:page.height * .75})))}</style>
    <div data-report-print-pages>{pages.map((page,index)=><section key={index} data-report-print-sheet={index}><img data-report-print-page={index} src={page.image} alt={`เอกสาร Word หน้าที่ ${index+1}`}/></section>)}</div>
  </div></>, document.body);
}
