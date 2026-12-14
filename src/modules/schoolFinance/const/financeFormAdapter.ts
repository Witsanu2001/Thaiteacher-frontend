import type {BalanceRow} from '../../../shared/funtion/types';
import type {FinanceFormItem} from '../../../shared/components/FinanceFormBuilder';
import {validate} from '../../../shared/components/FinanceFormBuilder/structure';

// Legacy IDs match the server migration, scoped to the report containing them.
export const rowId=(row:BalanceRow,index:number)=>row.id||`legacy-${index}`;
export function formItems(rows:BalanceRow[]):FinanceFormItem[]{
 return rows.map((row,index)=>({id:rowId(row,index),name:row.name,level:(row.level??0) as FinanceFormItem['level'],isGroup:!!row.group}));
}
export function mergeForm(original:BalanceRow[],items:readonly FinanceFormItem[]):BalanceRow[]{
 const invalid=validate(items);if(invalid)throw new Error(invalid);
 const source=new Map(original.map((row,index)=>[rowId(row,index),row]));
 const ids=new Set(items.map(item=>item.id));
 const hasMoney=(row:BalanceRow)=>!!(row.cash||row.bank||row.government);
 for(const [id,row] of source)if(!ids.has(id)&&hasMoney(row))throw new Error('ลบรายการที่มียอดเงินไม่ได้ กรุณาย้ายยอดก่อน');
 return items.map(item=>{
  const old=source.get(item.id);
  if(old&&item.isGroup&&!old.group&&hasMoney(old))throw new Error('รายการที่มียอดเงินเปลี่ยนเป็นหัวข้อจัดกลุ่มไม่ได้ กรุณาย้ายยอดก่อน');
  return {...(old??{cash:0,bank:0,government:0,note:''}),id:item.id,name:item.name.trim(),level:item.level,group:item.isGroup};
 });
}
// Never infer identity where the source or destination contains duplicate names.
export function importedForm(rows:BalanceRow[],original:BalanceRow[],createId:()=>string):FinanceFormItem[]{
 const old=formItems(original),counts=new Map<string,number>(),incoming=new Map<string,number>();
 old.forEach(row=>counts.set(row.name,(counts.get(row.name)??0)+1));
 rows.forEach(row=>incoming.set(row.name.trim(),(incoming.get(row.name.trim())??0)+1));
 const items=rows.map(row=>({id:counts.get(row.name.trim())===1&&incoming.get(row.name.trim())===1?old.find(item=>item.name===row.name.trim())!.id:createId(),name:row.name.trim(),level:(row.level??0) as FinanceFormItem['level'],isGroup:!!row.group}));
 const invalid=validate(items);if(invalid)throw new Error(invalid);return items;
}
