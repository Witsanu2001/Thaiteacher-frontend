import type {BalanceRow} from "../../../shared/funtion/types";
export function templateRows(rows:BalanceRow[]):BalanceRow[]{
 return rows.map(row=>({id:row.id,name:row.name.trim(),level:row.level??0,group:!!row.group,cash:0,bank:0,government:0,note:""}));
}
export type TemplateDraftRow=BalanceRow&{sourceIndex?:number};
export function applyReportTemplate(original:BalanceRow[],draft:TemplateDraftRow[]):BalanceRow[]{
 const used=new Set<number>();
 const result=draft.map(row=>{
  const index=row.sourceIndex??original.findIndex((item,i)=>!used.has(i)&&item.name===row.name);
  const prior=index>=0?original[index]:undefined;
  if(prior)used.add(index);
  if(row.group&&prior&&(prior.cash||prior.bank||prior.government))throw new Error("รายการที่มียอดเงินเปลี่ยนเป็นหัวข้อจัดกลุ่มไม่ได้ กรุณาย้ายยอดก่อน");
  const structure=templateRows([row])[0];
  return prior?{...prior,name:structure.name,level:structure.level,group:structure.group}:structure;
 });
 if(original.some((row,index)=>!used.has(index)&&(row.cash||row.bank||row.government)))throw new Error("ลบรายการที่มียอดเงินไม่ได้ กรุณาย้ายยอดก่อน");
 return result;
}


// Repair the old built-in template only; custom school templates remain unchanged.
export function restoreMissingOtherRows(rows:BalanceRow[]):BalanceRow[]{
 const legacy=["เงินงบประมาณ","เงินรายได้แผ่นดิน","เงินนอกงบประมาณ","เงินอุดหนุนค่าใช้จ่ายรายหัว","เงินอุดหนุนปัจจัยพื้นฐานนักเรียนยากจน","เงินอุดหนุนเรียนฟรี 15 ปี","ค่าอุปกรณ์การเรียน","ค่าเครื่องแบบนักเรียน","ค่าหนังสือแบบเรียน","ค่ากิจกรรมพัฒนาผู้เรียน","เงินอุดหนุนโครงการอาหารกลางวัน","เงินรายได้สถานศึกษา","เงินอื่นๆ"];
 const additions=["เงินอุดหนุนกองทุนเพื่อโครงการอาหารกลางวันใน รร.","เงินดอกผลกองทุนเพื่อโครงการอาหารกลางวันใน รร.ประถม","เงินอุดหนุนสำหรับนักเรียนพิเศษเรียนรวม","เงิน กสศ. เพื่อโรงเรียน"];
 const children=["เงินภาษี หัก ณ. ที่จ่าย","เงินประกันสัญญา"];
 const optional=new Set([...additions,...children]);
 const core=rows.filter(row=>!optional.has(row.name.trim()));
 if(core.length!==legacy.length||!core.every((row,index)=>row.name.trim()===legacy[index])||!core.at(-1)?.group)return rows;
 const present=new Set(rows.map(row=>row.name.trim()));
 const empty=(name:string):BalanceRow=>({name,level:1,group:false,cash:0,bank:0,government:0,note:""});
 const result=rows.map(row=>row.name.trim()==="เงินงบประมาณ"&&row.group?{...row,group:false}:row);
 const insert=result.findIndex(row=>row.name.trim()==="เงินรายได้สถานศึกษา");
 result.splice(insert,0,...additions.filter(name=>!present.has(name)).map(empty));
 result.push(...children.filter(name=>!present.has(name)).map(empty));
 const income=result.findIndex(row=>row.name.trim()==="เงินรายได้สถานศึกษา");
 const special=result.findIndex(row=>row.name.trim()==="เงินอุดหนุนสำหรับนักเรียนพิเศษเรียนรวม");
 if(income>special&&special>=0){const [row]=result.splice(income,1);result.splice(special,0,row);}
 return result;
}

export function insertTemplateRow(rows:TemplateDraftRow[],index:number,level=0):TemplateDraftRow[]{
 const next=[...rows];
 next.splice(Math.max(0,Math.min(index,next.length)),0,{name:"",level,group:false,cash:0,bank:0,government:0,note:"",sourceIndex:-1});
 return next;
}
export function moveTemplateRow(rows:TemplateDraftRow[],from:number,to:number):TemplateDraftRow[]{
 if(from<0||from>=rows.length||to<0||to>=rows.length||from===to)return rows;
 const next=[...rows];const [row]=next.splice(from,1);next.splice(to,0,row);return next;
}
