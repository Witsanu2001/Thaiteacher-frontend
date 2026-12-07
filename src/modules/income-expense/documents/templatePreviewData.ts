import type {CashbookEntry} from "../../../shared/funtion/types";
import type {CashbookTemplateMode} from "./cashbookTemplate";
export function templatePreviewData(entries:CashbookEntry[],fiscalYear:number,mode:CashbookTemplateMode,balances?:ReadonlyMap<string,number>){
 const latest=[...entries].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,mode==="single"?1:10);
 if(latest.length)return {entries:latest,balances,sample:false};
 const date=`${fiscalYear-544}-10-01`;
 const example:CashbookEntry[]=[{id:"preview-income",date,kind:"income",category:"เงินอุดหนุนค่าใช้จ่ายรายหัว",account:"bank",documentNo:`ร.001/${fiscalYear}`,description:"ตัวอย่างรับเงินอุดหนุน",amount:10000,party:"หน่วยงานตัวอย่าง",note:"ข้อมูลตัวอย่าง"},{id:"preview-expense",date:`${fiscalYear-544}-10-02`,kind:"expense",category:"เงินอุดหนุนค่าใช้จ่ายรายหัว",account:"bank",documentNo:`จ.001/${fiscalYear}`,description:"ตัวอย่างซื้อวัสดุการเรียน",amount:1500,party:"ร้านค้าตัวอย่าง",note:"ข้อมูลตัวอย่าง"}];
 return {entries:mode==="single"?[example[1]]:example.slice().reverse(),balances:new Map([[example[0].id,10000],[example[1].id,8500]]),sample:true};
}
