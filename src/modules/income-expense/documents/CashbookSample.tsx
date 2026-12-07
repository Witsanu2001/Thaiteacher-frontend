import {DocxEditor} from "@docx-editor.dev/react";
import {customFonts} from "@docx-editor.dev/core/editor";
import "@docx-editor.dev/core/styles/editor.css";
const fonts=customFonts({sources:[{family:"TH Sarabun PSK",url:"/fonts/THSarabun.ttf",weight:400,style:"normal"},{family:"TH Sarabun PSK",url:"/fonts/THSarabun%20Bold.ttf",weight:700,style:"normal"}]});
export default function CashbookSample({bytes}:{bytes:Uint8Array}){
 return <div aria-label="ตัวอย่างเอกสารจากข้อมูลล่าสุด" className="h-[max(480px,calc(100dvh-260px))] overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-2 text-slate-900"><DocxEditor document={bytes} fonts={fonts} mode="view" chrome={false} zoom={0.85} zoomMode={{type:"fixed"}}/></div>;
}
