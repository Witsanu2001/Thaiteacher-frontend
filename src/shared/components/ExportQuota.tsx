import {createContext,useCallback,useContext,useEffect,useState,type ReactNode} from 'react';
import type {User} from 'firebase/auth';
import axios from 'axios';
import {activeDataVersion} from '../funtion/scopedStorage';
export type ExportQuotaKind='overview'|'cashbook'|'projectWord'|'projectPDF'|'projectPrint';
export const FREE_EXPORT_LIMITS:Record<ExportQuotaKind,number>={overview:10,cashbook:3,projectWord:0,projectPDF:3,projectPrint:3};
export type ExportQuotaState={month:string;free:boolean;limits:Record<ExportQuotaKind,number>;used:Partial<Record<ExportQuotaKind,number>>;department:string};
const endpoint=`${import.meta.env.VITE_API_URL??''}/api/v1/schools/finance/export-quotas`;
const QuotaContext=createContext<{free:boolean;status?:ExportQuotaState;consume:(kind:ExportQuotaKind,format?:string)=>Promise<void>;refresh:()=>Promise<void>}>({free:false,consume:async()=>{},refresh:async()=>{}});
export function ExportQuotaProvider({user,free,children}:{user:User;free:boolean;children:ReactNode}){
 const [status,setStatus]=useState<ExportQuotaState>();
 const headers=useCallback(async()=>({Authorization:`Bearer ${await user.getIdToken()}`,'X-Data-Version':String(activeDataVersion())}),[user]);
 const refresh=useCallback(async()=>{try{const {data}=await axios.get<ExportQuotaState>(endpoint,{headers:await headers()});setStatus(data);}catch{/* Exports still require server authorization. */}},[headers]);
 useEffect(()=>{void refresh();const timer=setInterval(()=>void refresh(),60000);return()=>clearInterval(timer);},[refresh]);
 const consume=useCallback(async(kind:ExportQuotaKind,format?:string)=>{if((status?.free??free)&&(kind==="projectWord"||format==="Word"))throw new Error("ดาวน์โหลด Word สำหรับแพ็กเกจเสียเงิน กรุณาอัปเกรดแพ็กเกจ");try{const {data}=await axios.post<ExportQuotaState>(endpoint,{kind,format,operationId:crypto.randomUUID()},{headers:await headers()});setStatus(data);}catch(error){await refresh();if(axios.isAxiosError(error)&&error.response?.status===403)throw new Error("ดาวน์โหลด Word สำหรับแพ็กเกจเสียเงิน กรุณาอัปเกรดแพ็กเกจ");if(axios.isAxiosError(error)&&error.response?.status===429)throw new Error('โควตาส่งออกแพ็กเกจฟรีเดือนนี้ครบแล้ว กรุณาอัปเกรดแพ็กเกจหรือรอเดือนถัดไป');throw new Error('ตรวจโควตาส่งออกไม่สำเร็จ กรุณาตรวจการเชื่อมต่อแล้วลองใหม่');}},[headers,refresh,status,free]);
 return <QuotaContext.Provider value={{free:status?.free??free,status,consume,refresh}}>{children}</QuotaContext.Provider>;
}
export const useExportQuota=()=>useContext(QuotaContext);
export const projectQuotaKind=(format:'Word'|'PDF'|'Print'):ExportQuotaKind=>`project${format}`;
export function ExportQuotaNotice({kinds}:{kinds:ExportQuotaKind[]}){const {free,status}=useExportQuota();if(!free)return null;const labels:Record<ExportQuotaKind,string>={overview:'ภาพรวมงบประมาณ',cashbook:'รายรับ–รายจ่าย',projectWord:'Word',projectPDF:'PDF',projectPrint:'พิมพ์'};return <p className="text-sm text-slate-600 dark:text-slate-300">แพ็กเกจฟรี · Word สำหรับแพ็กเกจเสียเงิน · {kinds.filter(kind=>kind!=="projectWord").map(kind=>`${labels[kind]} คงเหลือ ${status?Math.max(0,status.limits[kind]-(status.used[kind]||0)):'…'}/${FREE_EXPORT_LIMITS[kind]} ครั้ง`).join(' · ')} ต่อเดือน (นับเมื่อส่งออกหรือเปิดหน้าพิมพ์) <a href="/billing" className="font-semibold text-blue-600 underline dark:text-blue-300">สนับสนุนค่ากาแฟ</a></p>;}
