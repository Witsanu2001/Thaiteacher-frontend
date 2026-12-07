import {validateAiDocument,type AiDocument} from "./aiDocument";
import {prepareAiAttachment} from "./prepareAiAttachment";

export async function generateAiDocument({endpoint,getAccessToken,viewAsUid,prompt,kind,file,signal,mode="document"}: {endpoint:string;getAccessToken?:()=>Promise<string|null>;viewAsUid?:string;prompt:string;kind:string;file?:File|null;signal:AbortSignal;mode?:"document"|"template"}):Promise<AiDocument> {
  const token=await getAccessToken?.();
  if(!token) throw new Error("กรุณาเข้าสู่ระบบก่อนร่างเอกสาร");
  const attachment=file?await prepareAiAttachment(file):undefined;
  if(signal.aborted) throw new DOMException("Aborted","AbortError");
  const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},signal,body:JSON.stringify({mode,message:`ประเภทเอกสาร: ${kind}\nรายละเอียดที่ต้องการ:\n${prompt}`,viewAsUid,history:[],attachment})});
  const data=await response.json().catch(()=>null);
  if(!response.ok) {
    if(response.status===401)throw new Error("กรุณาเข้าสู่ระบบใหม่");
    if(response.status===403)throw new Error("บัญชีนี้ยังไม่มีสิทธิ์ใช้งาน Gemini");
    if(response.status===429)throw new Error("โควตา Gemini เต็มแล้ว กรุณาลองใหม่ภายหลัง");
    if(data?.error==="document_incomplete")throw new Error("Gemini ร่างเอกสารไม่ครบ กรุณาลดขอบเขตเอกสารแล้วลองใหม่");
    throw new Error(`ร่างเอกสารไม่สำเร็จ (HTTP ${response.status}) กรุณาลองใหม่`);
  }
  if(!data?.document)throw new Error("หลังบ้านยังไม่ส่งเอกสาร กรุณาอัปเดต ai-service ให้รองรับการร่างเอกสารก่อน");
  return validateAiDocument(data.document);
}
