import JSZip from "jszip";
import {MAX_DOCX_SIZE,readDocxFile,docxFileName} from "./docxDraft";
/** Import native Word files without rebuilding their layout or sending them to AI. */
export async function readWordTemplate(file:File):Promise<{bytes:ArrayBuffer;name:string}>{
 if(!/\.(docx|dotx)$/i.test(file.name))throw new Error("รองรับเทมเพลต Word .docx และ .dotx เท่านั้น");
 if(!file.size||file.size>MAX_DOCX_SIZE)throw new Error("เทมเพลตต้องไม่ว่างและมีขนาดไม่เกิน 10 MB");
 const name=docxFileName(file.name.replace(/\.dotx$/i,".docx"));
 if(/\.docx$/i.test(file.name))return {bytes:await readDocxFile(file),name};
 const zip=await JSZip.loadAsync(await file.arrayBuffer());
 const part=zip.file("[Content_Types].xml");
 const types=part&&await part.async("string");
 const templateType="application/vnd.openxmlformats-officedocument.wordprocessingml.template.main+xml";
 if(!zip.file("word/document.xml")||!types?.includes(templateType))throw new Error("ไฟล์นี้ไม่ใช่เทมเพลต Word .dotx ที่รองรับ");
 zip.file("[Content_Types].xml",types.replaceAll(templateType,"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"));
 const converted=await zip.generateAsync({type:"uint8array",compression:"DEFLATE"});
 return {bytes:await readDocxFile(new File([new Uint8Array(converted)],name,{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"})),name};
}
