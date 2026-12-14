import {useEffect,useState} from 'react';
import axios from 'axios';
export type PublicRegistration={open:boolean;message:string};
let cached:PublicRegistration|undefined,expires=0,pending:Promise<PublicRegistration>|undefined;
export const registrationChanged=()=>{expires=0;window.dispatchEvent(new Event('registration-settings-updated'));};
async function load(){
 if(cached&&Date.now()<expires)return cached;
 if(pending)return pending;
 pending=axios.get<{registrationOpen?:boolean;registrationMessage?:string}>(`${import.meta.env.VITE_API_URL??''}/api/v1/system/trial`,{timeout:15000,thaiTeacherFresh:true}).then(({data})=>{
  cached={open:data.registrationOpen!==false,message:data.registrationMessage?.trim()||'โปรดติดตามประกาศเปิดรับสมัครอีกครั้ง'};expires=Date.now()+15000;return cached;
 }).finally(()=>{pending=undefined;});
 return pending;
}
export function usePublicRegistration(enabled=true){
 const [value,setValue]=useState<PublicRegistration|undefined>(cached);
 useEffect(()=>{
  if(!enabled)return;
  let active=true;
  const refresh=()=>{void load().then(result=>{if(active)setValue(result)}).catch(()=>{/* Keep login available; signup stays hidden until a successful check. */});};
  refresh();const timer=setInterval(refresh,30000);
  window.addEventListener('focus',refresh);window.addEventListener('registration-settings-updated',refresh);
  return()=>{active=false;clearInterval(timer);window.removeEventListener('focus',refresh);window.removeEventListener('registration-settings-updated',refresh);};
 },[enabled]);
 return value;
}
