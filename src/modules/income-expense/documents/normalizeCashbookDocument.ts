import type {AiDocument} from "../../gimini-ai/const/aiDocument";
import type {CashbookTemplateMode} from "./cashbookTemplate";
export function cashbookColumnField(header:string):string|undefined{
 const name=header.replace(/\s|\([^)]*\)|（[^）]*）/g,"");
 if(/คงเหลือ/.test(name))return "balance";
 if(/รายรับ|รับเงิน|ยอดรับ/.test(name))return "income";
 if(/รายจ่าย|จ่ายเงิน|ยอดจ่าย/.test(name))return "expense";
 if(/ผู้รับ|ผู้จ่าย|รับจาก|จ่ายให้/.test(name))return "party";
 if(/วันที่/.test(name))return "date";
 if(/เลขที่/.test(name))return "documentNo";
 if(/หมายเหตุ/.test(name))return "note";
 if(/ลำดับ/.test(name))return "number";
 if(/ช่องทาง/.test(name))return "account";
 if(/ประเภทเงิน/.test(name))return "category";
 if(/ประเภทรายการ/.test(name))return "kind";
 if(/รายการ|รายละเอียด/.test(name))return "description";
 if(/จำนวนเงิน|ยอดเงิน/.test(name))return "amount";
 return undefined;
}
export function normalizeCashbookDocument(doc:AiDocument,mode:CashbookTemplateMode):AiDocument{
 const seen=new Set([doc.title.trim()]);
 const blocks:AiDocument['blocks']=[];
 for(const original of doc.blocks){
  let text=original.text.trim();
  if(original.kind!=="table"){
   if(text.startsWith(doc.title.trim()))text=text.slice(doc.title.trim().length).trim();
   if(!text||seen.has(text))continue;
   seen.add(text);
   if(mode==="register")text=text.replace(/\{\{\s*date\s*\}\}/g,"{{period}}");
   if(/คงเหลือ/.test(text))text=text.replace(/\{\{\s*netAmount\s*\}\}/g,"{{closingBalance}}");
   const parts=original.kind==="signature"?text.split(/\s+(?=ลงชื่อ)/):[text];
   blocks.push(...parts.map(value=>({...original,text:value,rows:[]})));continue;
  }
  if(seen.has(text))text="";else if(text)seen.add(text);
  const headers=original.rows[0];
  const rows=original.rows.map((row,index)=>row.map((value,column)=>{
   if(index===0)return value;
   const field=cashbookColumnField(headers[column]);
   const isTotal=/รวมทั้งสิ้น|ยอดรวม/.test(row.join(""))||row.some(cell=>/\{\{\s*(totalIncome|totalExpense|netAmount|closingBalance)/.test(cell));
   if(isTotal&&field){const total=({income:"totalIncome",expense:"totalExpense",balance:"closingBalance"} as Record<string,string>)[field];return total?`{{${total}}}`:column===0?"รวมทั้งสิ้น":value;}
   if(field&&mode==="register")return `{{item.${field}}}`;
   if(field&&mode==="single"&&field!=="number")return `{{${field}}}`;
   return mode==="register"?value.replace(/\{\{\s*(date|documentNo|description|category|account|party|amount|note|kind|income|expense)\s*\}\}/g,"{{item.$1}}"):value;
  }));
  const weights=headers.map(h=>{const field=cashbookColumnField(h);return field==="description"?2.5:field==="note"?1.8:field==="number"?.6:field==="documentNo"?1.35:1.25;});
  const total=weights.reduce((a,b)=>a+b,0);
  blocks.push({...original,text,rows,widths:weights.map(w=>w/total*100)});
 }
 return {...doc,blocks,layout:{orientation:blocks.some(b=>b.kind==="table"&&b.rows[0].length>7)?"landscape":doc.layout?.orientation||"portrait",fontSize:12,marginMm:doc.layout?.marginMm||12}};
}
