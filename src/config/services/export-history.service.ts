import axios from "axios";
import type {User} from "firebase/auth";
import type {ReportExportRecord} from "../../shared/funtion/reportExportArchive";
import {activeDataVersion} from "../../shared/funtion/scopedStorage";
export type ExportHistorySummary=Pick<ReportExportRecord,"id"|"school"|"createdAt"|"format"|"date"|"kind"|"name"|"period"|"localOnly">;
export type ExportHistoryPage={items:ExportHistorySummary[];hasMore:boolean;nextCursor?:string};
const endpoint=`${import.meta.env.VITE_API_URL??""}/api/v1/schools/finance/export-history`;
const headers=async(user:User,version=activeDataVersion())=>({Authorization:`Bearer ${await user.getIdToken()}`,"X-Data-Version":String(version)});
const pending=new Map<string,Promise<ExportHistoryPage>>();
export async function listExportHistory(user:User,school:string,cursor="",viewAsUid?:string){
 const version=activeDataVersion(),key=JSON.stringify([user.uid,viewAsUid,version,school,cursor]);
 const existing=pending.get(key);if(existing)return existing;
 const request=(async()=>{const response=await axios.get<ExportHistoryPage>(endpoint,{params:{school,limit:10,...(cursor?{cursor}:{}),...(viewAsUid?{viewAsUid}:{})},headers:await headers(user,version),thaiTeacherFresh:true});if(!Array.isArray(response.data.items)||response.data.items.length>10)throw new Error("invalid_export_page");return response.data;})();
 pending.set(key,request);try{return await request;}finally{if(pending.get(key)===request)pending.delete(key);}
}
export async function getExportHistory(user:User,school:string,id:string,viewAsUid?:string){return (await axios.get<ReportExportRecord>(endpoint,{params:{school,id,...(viewAsUid?{viewAsUid}:{})},headers:await headers(user),thaiTeacherFresh:true})).data;}
export async function createExportHistory(user:User,record:ReportExportRecord,viewAsUid?:string,version=activeDataVersion()){
 await axios.post(endpoint,{items:[record]},{params:{school:record.school,...(viewAsUid?{viewAsUid}:{})},headers:await headers(user,version)});
}
export async function deleteExportHistory(user:User,school:string,id:string,viewAsUid?:string){await axios.delete(endpoint,{params:{school,id,...(viewAsUid?{viewAsUid}:{})},headers:await headers(user)});}
const imported=new Map<string,Promise<void>>();
export async function importLocalExportHistory(user:User,school:string,records:ReportExportRecord[],viewAsUid?:string){
 if(!records.length)return;
 const key=JSON.stringify([user.uid,viewAsUid,activeDataVersion(),school,records.map(record=>record.id)]);
 let request=imported.get(key);if(!request){request=(async()=>{await axios.post(endpoint,{items:records.slice(0,40)},{params:{school,...(viewAsUid?{viewAsUid}:{})},headers:await headers(user)});})();imported.set(key,request);}
 try{await request;}catch(error){imported.delete(key);throw error;}
}
