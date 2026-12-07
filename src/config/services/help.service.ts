import type {User} from "firebase/auth";
export type HelpMessage={role:"user"|"assistant";text:string};
export type HelpReply={reply:string;tourPath:string;tourStep:number};
export async function askUsageHelp(user:User,path:string,step:number,message:string,history:HelpMessage[],signal:AbortSignal):Promise<HelpReply>{
 const response=await fetch(`${(import.meta.env.VITE_API_URL??"").replace(/\/$/,"")}/api/ai/chat`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${await user.getIdToken()}`},body:JSON.stringify({mode:"help",pagePath:path,pageStep:step,message,history:history.slice(-8)}),signal});
 const data=await response.json().catch(()=>null);
 if(!response.ok)throw new Error(data?.error==="ai_plan_required"?"บัญชีนี้ยังไม่มีสิทธิ์ AI เปิดอ่านคู่มือหรือพาไปดูขั้นตอนได้":response.status===429?"AI มีคำขอมากในขณะนี้ กรุณาลองใหม่":"ถาม AI ไม่สำเร็จ กรุณาลองใหม่ หรือเปิดคู่มือด้านล่าง");
 if(!data||typeof data.reply!=="string"||!data.reply.trim())throw new Error("AI ยังไม่มีคำตอบ กรุณาลองใหม่");
 return data;
}
