import {useEffect,useRef,useState} from 'react';
import {useBlocker} from 'react-router-dom';
import type {DailyReport, BalanceRow} from '../../../shared/funtion/types';
import type {FinanceDraft} from '../../MobileDashboard/types';
export default function useMobileBudgetDrafts({report,save,readOnly}:{report?:DailyReport;save:(rows:BalanceRow[])=>Promise<void>;readOnly:boolean}) {
 const [drafts,setDrafts]=useState<Record<string,FinanceDraft>>({});
 const [base,setBase]=useState<string>();
 const [error,setError]=useState('');const [saving,setSaving]=useState(false);const lock=useRef(false);
 const dirty=Object.keys(drafts).length>0;
 const blocker=useBlocker(({currentLocation,nextLocation})=>(dirty||saving)&&currentLocation.pathname!==nextLocation.pathname);
 useEffect(()=>{
  if(blocker.state!=='blocked')return;
  let cancelled=false;
  queueMicrotask(()=>{if(cancelled)return;if(saving){blocker.reset();return}if(window.confirm('มีข้อมูลที่ยังไม่บันทึก ต้องการออกจากหน้านี้และทิ้งการแก้ไขหรือไม่?')){setDrafts({});setBase(undefined);blocker.proceed()}else blocker.reset()});
  return()=>{cancelled=true};
 },[blocker,saving]);
 useEffect(()=>{if(!dirty)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn)},[dirty]);
 const canSwitch=()=>{if(dirty||lock.current){setError('กรุณาบันทึกการแก้ไขทั้งหมดก่อนเปลี่ยนวัน ปีงบประมาณ หรือเปิดฟอร์ม');return false}return true};
 const change=(id:string,draft:FinanceDraft)=>{if(readOnly||lock.current||!report)return;if(!dirty)setBase(JSON.stringify(report));setError('');const row=report.rows[Number(id)];if(!row||row.group)return;setDrafts(old=>{const next={...old,[id]:draft};if((['cash','bank','government'] as const).every(k=>draft[k]===row[k].toFixed(2))&&draft.note===(row.note??''))delete next[id];return next})};
 const commit=async()=>{if(!report||readOnly||lock.current||!dirty)return;
 if(base!==JSON.stringify(report)){setError('รายงานมีการเปลี่ยนแปลงระหว่างแก้ไข ยังเก็บร่างไว้ กรุณาตรวจยอดล่าสุดก่อนบันทึก');return}
 const fields=['cash','bank','government'] as const;
 for(const draft of Object.values(drafts))if(!fields.every(k=>/^\d+(\.\d{1,2})?$/.test(draft[k].trim())&&Number.isFinite(Number(draft[k]))&&Number(draft[k])<=1e12)){setError('กรอกยอดตั้งแต่ 0 ขึ้นไป ทศนิยมไม่เกิน 2 ตำแหน่ง');return}
 const rows=report.rows.map((row,i)=>{const d=drafts[String(i)];return d?{...row,cash:Math.round(Number(d.cash)*100)/100,bank:Math.round(Number(d.bank)*100)/100,government:Math.round(Number(d.government)*100)/100,note:d.note}:row});
 lock.current=true;setSaving(true);setError('');try{await save(rows);setDrafts({});setBase(undefined)}catch(e){setError(e instanceof Error?e.message:'บันทึกไม่สำเร็จ ร่างยังอยู่ กรุณาลองใหม่')}finally{lock.current=false;setSaving(false)}
 };
 const discard=()=>{if(!lock.current&&window.confirm('ต้องการทิ้งการแก้ไขที่ยังไม่บันทึกหรือไม่?')){setDrafts({});setBase(undefined);setError('')}};
 return {drafts,error,saving,dirty,change,commit,canSwitch,discard};
}
