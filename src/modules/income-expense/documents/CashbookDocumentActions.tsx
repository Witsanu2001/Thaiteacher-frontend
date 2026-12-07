import TemplateGallerySkeleton from "./TemplateGallerySkeleton";
import {DocumentSkeleton} from "../../../shared/components/LoadingSkeleton";
import {lazy,Suspense,useState} from "react";
import {Eye,FileUp} from "lucide-react";
import type {User} from "firebase/auth";
import type {CashbookEntry} from "../../../shared/funtion/types";
import {useFinanceReadOnly} from "../../../shared/FinanceAccess";
const Documents=lazy(()=>import("./CashbookDocuments"));
export default function CashbookDocumentActions(props:{user?:User;viewAsUid?:string;school:string;fiscalYear:number;entries:CashbookEntry[];period:string;balances?:ReadonlyMap<string,number>;categories?:string[];getBalances?:(category:string)=>ReadonlyMap<string,number>;aiAllowed?:boolean;demo?:boolean;onOpen?:(panel:"template"|"export")=>void}){
 const [panel,setPanel]=useState<"template"|"export"|null>(null);
 const open=(next:"template"|"export")=>props.onOpen?props.onOpen(next):setPanel(next);
 const readOnly=useFinanceReadOnly();
 const disabled=readOnly||props.demo||!props.user;
 const button="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40";
 return <>
  <button type="button" disabled={disabled} onClick={()=>open("template")} className={`${button} border-slate-300 dark:border-slate-700`} title={readOnly?"แพ็กเกจหมดอายุ":props.demo?"เข้าสู่ระบบเพื่อสร้างเทมเพลต":undefined}><FileUp size={17}/>เทมเพลตเอกสาร</button>
  <button type="button" disabled={disabled||!props.entries.length} onClick={()=>open("export")} className={`${button} border-blue-600 bg-blue-600 text-white`}><Eye size={17}/>Preview เอกสาร</button>
  {panel&&<Suspense fallback={panel==="template"?<TemplateGallerySkeleton/>:<DocumentSkeleton label="กำลังเปิดเอกสาร…"/>}><Documents {...props} initialPanel={panel} onDismiss={()=>setPanel(null)}/></Suspense>}
 </>;
}
