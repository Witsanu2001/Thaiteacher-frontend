import {toast} from './toastStore';
import { scopedStorage } from './scopedStorage';
import type { ExportFormConfig } from './exportFormConfig';
import type { ReportLayout } from './reportPageLayout';
import type { BalanceRow as ArchivedRow } from './types';
export type ReportExportRecord={id:string;school:string;createdAt:string;format:'Excel'|'PDF'|'Word'|'Print';date:string;rows:ArchivedRow[];layout:ReportLayout|null;config:ExportFormConfig;kind?:"cashbook";name?:string;period?:string;docxKey?:string;localKey?:string;localOnly?:boolean};
let writer:((record:ReportExportRecord)=>Promise<void>)|null=null;
export function configureReportExportSync(callback:typeof writer){writer=callback;}
const key=(school:string)=>`school-report-exports:${school}`;
export const loadReportExports=(school:string):ReportExportRecord[]=>{try{const value=JSON.parse(scopedStorage.getItem(key(school))||'[]');return Array.isArray(value)?value:[]}catch{return []}};
export const recordReportExport=(entry:Omit<ReportExportRecord,'id'|'createdAt'>)=>{try{
 const record:ReportExportRecord={...entry,id:`${Date.now()}-${Math.random().toString(36).slice(2,7)}`,createdAt:new Date().toISOString()};
 const next=[record,...loadReportExports(entry.school)].slice(0,40);scopedStorage.setLocalItem(key(entry.school),JSON.stringify(next));window.dispatchEvent(new Event('school-report-exported'));
 const save=writer;if(save)void save(record).then(()=>window.dispatchEvent(new Event('export-history-synced'))).catch(()=>toast.error("เก็บประวัติในเครื่องแล้ว แต่ส่งประวัติขึ้นระบบไม่สำเร็จ กรุณาลองใหม่เมื่อเชื่อมต่อได้"));
 return true;
}catch{return false}};
export const removeReportExport=(school:string,id:string)=>{scopedStorage.setLocalItem(key(school),JSON.stringify(loadReportExports(school).filter(item=>item.id!==id)));window.dispatchEvent(new Event('school-report-exported'))};

