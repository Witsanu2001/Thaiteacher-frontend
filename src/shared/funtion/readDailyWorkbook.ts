import * as XLSX from 'xlsx';
import type { BalanceRow, DailyReport } from './types';
export type ImportedRow = BalanceRow;
export type ImportedReport = DailyReport & {sourceSheet?:string};
const value = (v:unknown) => {const n=Number(String(v??'').replaceAll(',','').trim());return Number.isFinite(n)&&n>=0?Math.round((n+Number.EPSILON)*100)/100:0};
const sheetDate = (name:string) => {const m=name.trim().match(/^(\d{2})(\d{2})(\d{2})$/);if(!m)return null;const year=2500+Number(m[3])-543,month=Number(m[2]),day=Number(m[1]);const date=new Date(year,month-1,day);return date.getFullYear()===year&&date.getMonth()===month-1&&date.getDate()===day?`${year}-${m[2]}-${m[1]}`:null};
// Some Excel exports declare an incomplete !ref although earlier cells still exist.
function actualRange(sheet:XLSX.WorkSheet):XLSX.Range|undefined {
 let range:XLSX.Range|undefined;
 for(const address of Object.keys(sheet)){
  if(!/^[A-Z]+[1-9][0-9]*$/.test(address))continue;
  const cell=sheet[address];
  if(!cell||cell.t==="z")continue;
  const point=XLSX.utils.decode_cell(address);
  if(!range)range={s:{...point},e:{...point}};
  else {range.s.r=Math.min(range.s.r,point.r);range.s.c=Math.min(range.s.c,point.c);range.e.r=Math.max(range.e.r,point.r);range.e.c=Math.max(range.e.c,point.c);}
 }
 if(range&&(range.e.r-range.s.r+1)*(range.e.c-range.s.c+1)>2_000_000)throw new Error("ช่วงข้อมูลในชีตใหญ่เกินไป กรุณาใช้ไฟล์เฉพาะตารางยอดเงิน");
 return range;
}
const label=(value:unknown)=>String(value??"").replace(/\s/g,"").trim();
export async function readDailyWorkbook(file:File,options?:{reportDate:string}):Promise<{school:string;reports:ImportedReport[];skipped:string[]}> {
 const book=XLSX.read(await file.arrayBuffer(),{type:"array"});
 const reports:ImportedReport[]=[],skipped:string[]=[];let school="";
 for(const sheetName of book.SheetNames){
  const date=options?.reportDate||sheetDate(sheetName),sheet=book.Sheets[sheetName],range=actualRange(sheet);
  if(!date||!range){skipped.push(sheetName);continue;}
  const cells:unknown[][]=XLSX.utils.sheet_to_json(sheet,{header:1,defval:"",raw:true,range});
  const header=cells.findIndex(row=>row.some(cell=>/^ประเภท(เงิน)?$/.test(label(cell)))&&row.some(cell=>label(cell)==="เงินสด"));
  if(header<0){skipped.push(sheetName);continue;}
  const heads=cells[header].map(label);
  const nameColumn=heads.findIndex(cell=>/^ประเภท(เงิน)?$/.test(cell)),cashColumn=heads.indexOf("เงินสด");
  const bankColumn=heads.findIndex(cell=>/^(เงินฝาก)?ธนาคาร$/.test(cell));
  const governmentColumn=heads.findIndex(cell=>cell.includes("ส่วนราชการ")||cell.includes("ผู้เบิก"));
  const noteColumn=heads.findIndex(cell=>cell.includes("หมายเหตุ"));
  if(bankColumn<0||governmentColumn<0)throw new Error(`ชีต ${sheetName}: ไม่พบคอลัมน์เงินฝากธนาคารหรือเงินฝากส่วนราชการผู้เบิก กรุณาตรวจหัวตาราง`);
  if(!school)school=String(cells.flat().find(cell=>typeof cell==="string"&&cell.trim().startsWith("โรงเรียน"))??"").trim();
  const rows:ImportedRow[]=[];
  for(const r of cells.slice(header+1)){
   const raw=String(r[nameColumn]??""),name=raw.trim();
   if(/รวมทั้งสิ้น/.test(name))break;
   if(!name||/^(ลงชื่อ|คณะกรรมการ|ตำแหน่ง)/.test(name))continue;
   const dash=raw.match(/^\s*-([ \t]*)/),level=dash?dash[1].length>=3?2:1:0;
   rows.push({name:name.replace(/^-\s*/,""),cash:value(r[cashColumn]),bank:value(r[bankColumn]),government:value(r[governmentColumn]),note:noteColumn>=0?String(r[noteColumn]??"").trim():"",level,
    ...([cashColumn,bankColumn,governmentColumn].every(column=>r[column]===""||r[column]==null)?{group:true}:{})});
  }
  for(let i=0;i<rows.length-1;i++)if((rows[i+1].level??0)>(rows[i].level??0))rows[i].group=true;
  if(rows.length)reports.push({date,rows,sourceSheet:sheetName});else skipped.push(sheetName);
 }
 if(!reports.length)throw new Error("ไม่พบตารางยอดเงิน กรุณาตรวจว่าไฟล์มีหัวตาราง ประเภท และ เงินสด");
 return {school,reports:reports.sort((a,b)=>a.date.localeCompare(b.date)),skipped};
}
