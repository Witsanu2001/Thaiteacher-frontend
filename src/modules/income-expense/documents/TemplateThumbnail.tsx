import {useEffect,useRef,useState} from "react";
import {DocxEditor} from "@docx-editor.dev/react";
import {customFonts} from "@docx-editor.dev/core/editor";
import "@docx-editor.dev/core/styles/editor.css";
import type {DocxDraft} from "../../report-form/const/docxDraft";
const fonts=customFonts({sources:[{family:"TH Sarabun PSK",url:"/fonts/THSarabun.ttf",weight:400,style:"normal"},{family:"TH Sarabun PSK",url:"/fonts/THSarabun%20Bold.ttf",weight:700,style:"normal"}]});
export default function TemplateThumbnail({load,name}:{load:()=>Promise<DocxDraft>;name:string}){
 const host=useRef<HTMLDivElement>(null),stage=useRef<HTMLDivElement>(null),loader=useRef(load),alive=useRef(true),capturing=useRef(false);
 loader.current=load;
 const [bytes,setBytes]=useState<Uint8Array>(),[image,setImage]=useState(""),[error,setError]=useState(false);
 useEffect(()=>{alive.current=true;let started=false;const observer=new IntersectionObserver(entries=>{if(started||!entries.some(e=>e.isIntersecting))return;started=true;observer.disconnect();void loader.current().then(draft=>{if(alive.current)setBytes(new Uint8Array(draft.bytes));}).catch(()=>{if(alive.current)setError(true);});},{rootMargin:"150px"});if(host.current)observer.observe(host.current);return()=>{alive.current=false;observer.disconnect();};},[]);
 async function capture(){if(capturing.current)return;capturing.current=true;try{await document.fonts.ready;let page:HTMLElement|null=null;for(let i=0;i<100&&alive.current;i++){page=stage.current?.querySelector<HTMLElement>(".docx-page")||null;if(page?.offsetWidth&&page?.offsetHeight)break;await new Promise(resolve=>setTimeout(resolve,50));}if(!alive.current)return;if(!page)throw new Error("missing page");await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));const {toPng}=await import("html-to-image");const data=await toPng(page,{pixelRatio:.7,backgroundColor:"#fff",width:page.offsetWidth,height:page.offsetHeight});const decoded=new Image();decoded.src=data;await decoded.decode();if(alive.current){setImage(data);setBytes(undefined);}}catch{if(alive.current)setError(true);}}
 return <div ref={host} className="relative mb-4 flex h-72 w-full items-start justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 p-3 dark:border-slate-700 dark:bg-slate-950">
  {image&&!error?<img src={image} onError={()=>setError(true)} alt={`ตัวอย่างหน้าแรก ${name}`} className="h-auto w-full max-w-64 bg-white shadow"/>:error?<p className="self-center text-center text-sm text-slate-500">แสดงภาพย่อไม่สำเร็จ<br/>กดดูตัวอย่างเพื่อเปิดเอกสาร</p>:<div role="status" className="h-full w-full max-w-56 animate-pulse rounded bg-white p-5 motion-reduce:animate-none"><span className="sr-only">กำลังแสดงภาพเอกสาร</span><div className="mx-auto mb-5 h-3 w-2/3 bg-slate-200"/><div className="h-36 border border-slate-200 bg-[repeating-linear-gradient(to_bottom,transparent,transparent_22px,#e2e8f0_23px)]"/></div>}
  {bytes&&!image&&!error&&<div ref={stage} aria-hidden="true" className="pointer-events-none fixed left-[-20000px] top-0 w-[850px] bg-white"><DocxEditor document={bytes} fonts={fonts} mode="view" chrome={false} zoom={1} zoomMode={{type:"fixed"}} onReady={()=>void capture()}/></div>}
 </div>;
}
