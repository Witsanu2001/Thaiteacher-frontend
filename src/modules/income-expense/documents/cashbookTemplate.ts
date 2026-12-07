import JSZip from "jszip";
import {cashbookColumnField} from "./normalizeCashbookDocument";
import type { CashbookEntry } from "../../../shared/funtion/types";
import { thaiDate } from "../../../shared/funtion/thaiDate";
import { money } from "../../../shared/funtion/money";

export type CashbookTemplateMode = "single" | "register";
export const templateFields = ["school", "fiscalYear", "period", "startDate", "endDate", "count", "totalIncome", "totalExpense", "totalAmount", "netAmount", "closingBalance", "balance", "date", "documentNo", "description", "category", "account", "party", "amount", "note", "kind"] as const;
const itemFields = ["number", "date", "documentNo", "description", "category", "account", "party", "amount", "income", "expense", "note", "kind", "balance"];
const ns = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const tokenPattern = /\{\{\s*([a-zA-Z][a-zA-Z0-9.]*)\s*\}\}/g;
const fields = new Set<string>([...templateFields, ...itemFields.map(field => `item.${field}`)]);
const registerFields = new Set(["school","fiscalYear","period","startDate","endDate","count","totalIncome","totalExpense","totalAmount","netAmount","closingBalance"]);
const parts = (zip: JSZip) => Object.values(zip.files).filter(file => /^word\/(document|header\d+|footer\d+)\.xml$/.test(file.name));
function parse(xml: string) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error("เอกสารมีโครงสร้าง XML ที่ไม่รองรับ");
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("โครงสร้างเอกสารเสียหาย");
  return doc;
}
const texts = (node: Element) => Array.from(node.getElementsByTagNameNS(ns, "t"));
const text = (node: Element) => texts(node).map(node => node.textContent || "").join("");
export const cashbookDocumentNote=(value:string)=>value.replace(/(^|\n)\s*กิจกรรม\s*:\s*/g,"$1").trim();
function fixSummaryColumns(doc:Document){
  for(const table of Array.from(doc.getElementsByTagNameNS(ns,"tbl"))){
    const rows=Array.from(table.children).filter(e=>e.namespaceURI===ns&&e.localName==="tr");
    const cells=(row:Element)=>Array.from(row.children).filter(e=>e.namespaceURI===ns&&e.localName==="tc");
    if(!rows.length)continue;
    const headers=cells(rows[0]).map(text);
    for(const row of rows.slice(1)){
      const content=text(row);
      if(/\{\{\s*item\./.test(content)||!(/รวมทั้งสิ้น|ยอดรวม/.test(content)||/\{\{\s*(totalIncome|totalExpense|totalAmount|netAmount|closingBalance)\s*\}\}/.test(content)))continue;
      let column=0;
      for(const cell of cells(row)){
        const span=Number(cell.getElementsByTagNameNS(ns,"gridSpan")[0]?.getAttributeNS(ns,"val")||1);
        const field=cashbookColumnField(headers[column]||"");
        const token=({income:"totalIncome",expense:"totalExpense",balance:"closingBalance",amount:"totalAmount"} as Record<string,string>)[field||""];
        const paragraphsInCell=paragraphs(cell);
        if(span===1&&token){
          paragraphsInCell.forEach((p,index)=>{const nodes=texts(p);if(nodes.length){nodes[0].textContent=index===0?`{{${token}}}`:"";nodes.slice(1).forEach(n=>n.textContent="");}});
        }else if(field==="note"){
          // A copied total token is not a note. Keep intentional footer text.
          for(const p of paragraphsInCell){const nodes=texts(p);if(!nodes.length)continue;nodes[0].textContent=text(p).replace(/\{\{\s*(totalIncome|totalExpense|totalAmount|netAmount|closingBalance)\s*\}\}/g,"");nodes.slice(1).forEach(n=>n.textContent="");}
        }
        column+=span;
      }
    }
  }
}
function replaceParagraph(paragraph: Element, values: Record<string, string>) {
  const nodes = texts(paragraph);
  const original = nodes.map(node => node.textContent || "").join("");
  const offsets: number[] = []; let offset = 0;
  for (const node of nodes) { offsets.push(offset); offset += (node.textContent || "").length; }
  for (const match of [...original.matchAll(tokenPattern)].reverse()) {
    const key = match[1];
    if (!(key in values)) throw new Error(`ไม่มีข้อมูลสำหรับช่อง {{${key}}}`);
    const start = match.index!, end = start + match[0].length;
    const first = offsets.findIndex((n, i) => n <= start && n + (nodes[i].textContent || "").length > start);
    const last = offsets.findIndex((n, i) => n < end && n + (nodes[i].textContent || "").length >= end);
    if (first < 0 || last < 0) throw new Error("อ่านตำแหน่งช่องข้อมูลใน Word ไม่สำเร็จ");
    const prefix = (nodes[first].textContent || "").slice(0, start - offsets[first]);
    const suffix = (nodes[last].textContent || "").slice(end - offsets[last]);
    nodes[first].textContent = prefix + values[key] + (first === last ? suffix : "");
    nodes[first].setAttribute("xml:space", "preserve");
    for (let i = first + 1; i < last; i++) nodes[i].textContent = "";
    if (first !== last) nodes[last].textContent = suffix;
  }
}
function paragraphs(root: Document | Element) { return Array.from(root.getElementsByTagNameNS(ns, "p")); }
export async function validateCashbookTemplate(bytes: Uint8Array, mode: CashbookTemplateMode) {
  if (!bytes.length || bytes.length > 10 * 1024 * 1024) throw new Error("เทมเพลตต้องมีขนาดไม่เกิน 10 MB");
  const zip = await JSZip.loadAsync(bytes);
  if (!zip.file("word/document.xml")) throw new Error("ไม่ใช่เอกสาร Word ที่รองรับ");
  let count = 0, repeating = false;
  for (const part of parts(zip)) {
    const doc = parse(await part.async("string"));
    for (const paragraph of paragraphs(doc)) {
      const value = text(paragraph);
      for (const match of value.matchAll(tokenPattern)) {
        if (!fields.has(match[1])) throw new Error(`ไม่รองรับช่อง {{${match[1]}}}`);
        if (mode === "register" && !match[1].startsWith("item.") && !registerFields.has(match[1])) throw new Error(`พบช่อง {{${match[1]}}} ซึ่งใช้กับเอกสารรายรายการ: รายงานรวมให้เปลี่ยนเป็น {{item.${match[1]}}} ภายในแถวตาราง${match[1] === "date" ? " หรือใช้ {{period}} เพื่อแสดงช่วงวันที่ในหัวเอกสาร" : ""}`);
        if (match[1].startsWith("item.")) {
          const row = paragraph.closest("tr") || Array.from(doc.getElementsByTagNameNS(ns, "tr")).find(row => row.contains(paragraph));
          if (!row || part.name !== "word/document.xml") throw new Error("ช่อง item ต้องอยู่ในแถวตารางเนื้อหาเอกสาร");
          repeating = true;
        }
        count++;
      }
      if (value.replace(tokenPattern, "").includes("{{") || value.replace(tokenPattern, "").includes("}}")) throw new Error("มีช่องข้อมูลที่เขียนไม่ครบ กรุณาใช้ {{ชื่อช่อง}} ในย่อหน้าเดียวกัน");
    }
  }
  if (!count) throw new Error("เทมเพลตต้องมีช่องข้อมูลอย่างน้อยหนึ่งช่อง เช่น {{school}} หรือ {{description}}");
  if (mode === "single" && repeating) throw new Error("เอกสารรายรายการใช้ {{description}} ไม่ใช้ {{item.description}}");
  if (mode === "register" && !repeating) throw new Error("รายงานรวมต้องมีแถวตาราง {{item.description}} สำหรับเติมรายการจริง");
}
export async function validateSharedCashbookTemplate(bytes:Uint8Array,mode:CashbookTemplateMode){
  await validateCashbookTemplate(bytes,mode);
  const zip=await JSZip.loadAsync(bytes);
  for(const part of parts(zip)){
    const doc=parse(await part.async("string"));
    if(paragraphs(doc).some(paragraph=>/\{\{\s*school\s*\}\}/.test(text(paragraph))))return;
  }
  throw new Error("เทมเพลตกลางต้องมีช่อง {{school}} สำหรับเปลี่ยนชื่อโรงเรียนอัตโนมัติ กรุณาแก้รูปแบบขั้นสูงและยืนยันก่อน");
}
export async function fillCashbookTemplate(bytes: Uint8Array, mode: CashbookTemplateMode, entries: CashbookEntry[], school: string, fiscalYear: number, _period: string, balances?:ReadonlyMap<string,number>, range?:{start:string;end:string}) {
  await validateCashbookTemplate(bytes, mode);
  if (!entries.length || (mode === "single" && entries.length !== 1)) throw new Error("กรุณาเลือกรายการสำหรับเอกสาร");
  if (entries.length > 1000) throw new Error("ส่งออกได้ครั้งละไม่เกิน 1,000 รายการ กรุณากรองวันที่หรือประเภทเงินก่อน");
  const totals = entries.reduce((sum, entry) => ({ ...sum, [entry.kind]: sum[entry.kind] + entry.amount }), {income:0,expense:0});
  const entryValues = (entry: CashbookEntry) => ({balance:balances?.has(entry.id)?money(balances.get(entry.id)!):"—",date:thaiDate(entry.date),documentNo:entry.documentNo || "—",description:entry.description,category:entry.category,account:{cash:"เงินสด",bank:"เงินฝากธนาคาร",government:"เงินฝากส่วนราชการผู้เบิก"}[entry.account],party:entry.party || "—",amount:money(entry.amount),income:entry.kind === "income" ? money(entry.amount) : "—",expense:entry.kind === "expense" ? money(entry.amount) : "—",note:cashbookDocumentNote(entry.note || "") || "—",kind:entry.kind === "income" ? "รายรับ" : "รายจ่าย"});
  // The filter caption can contain category/year/search text; it is not a date.
  const dates = entries.map(entry=>entry.date).sort();
  const longDate = (iso:string) => {
    const [year,month,day]=iso.split("-").map(Number);
    const monthName=new Intl.DateTimeFormat("th-TH",{month:"long",timeZone:"Asia/Bangkok"}).format(new Date(Date.UTC(year,month-1,day,5)));
    return `${day} ${monthName} ${year+543}`;
  };
  const startDate=longDate(range?.start||dates[0]), endDate=longDate(range?.end||dates.at(-1)!);
  const datePeriod=startDate===endDate?startDate:`${startDate} ถึงวันที่ ${endDate}`;
  const chronologicalIndex=new Map(Array.from(balances?.keys()||[]).map((id,index)=>[id,index]));
  const latestEntry=[...entries].sort((a,b)=>a.date.localeCompare(b.date)||(chronologicalIndex.get(a.id)||0)-(chronologicalIndex.get(b.id)||0)).at(-1)!;
  const closingBalance=balances?.has(latestEntry.id)?money(balances.get(latestEntry.id)!):"—";
  const common: Record<string,string> = {school,fiscalYear:String(fiscalYear),period:datePeriod,startDate,endDate,count:String(entries.length),totalIncome:money(totals.income),totalExpense:money(totals.expense),totalAmount:money(totals.income+totals.expense),netAmount:money(totals.income-totals.expense),closingBalance,...(mode === "single" ? entryValues(entries[0]) : {})};
  const zip = await JSZip.loadAsync(bytes);
  for (const part of parts(zip)) {
    const doc = parse(await part.async("string"));
    if(mode==="register"&&part.name==="word/document.xml")fixSummaryColumns(doc);
    const filled = new Set<Element>();
    const summarized = new Set<Element>();
    if (part.name === "word/document.xml") {
      for (const row of Array.from(doc.getElementsByTagNameNS(ns, "tr")).reverse()) {
        if (!/\{\{\s*item\./.test(text(row))) continue;
        if (row.getElementsByTagNameNS(ns,"tr").length) throw new Error("ไม่รองรับแถวข้อมูลซ้ำที่มีตารางซ้อน");
        if (row.getElementsByTagNameNS(ns,"vMerge").length) throw new Error("แถวข้อมูลซ้ำไม่รองรับเซลล์ที่รวมแนวตั้ง กรุณาแยกเซลล์ก่อน");
        const tableRows=Array.from(row.parentElement!.children).filter(e=>e.namespaceURI===ns&&e.localName==="tr");
        const headers=Array.from(tableRows[0].children).filter(e=>e.namespaceURI===ns&&e.localName==="tc").map(text);
        Array.from(row.children).filter(e=>e.namespaceURI===ns&&e.localName==="tc").forEach((cell,i)=>{
          const field=cashbookColumnField(headers[i]||"");if(!field)return;
          for(const p of paragraphs(cell)){
            const nodes=texts(p);if(!nodes.length)continue;
            nodes[0].textContent=`{{item.${field}}}`;nodes.slice(1).forEach(n=>n.textContent="");
            for(const br of Array.from(p.getElementsByTagNameNS(ns,"br")))br.remove();
          }
          if(["date","documentNo","income","expense","amount","balance"].includes(field)){
            let pr=Array.from(cell.children).find(e=>e.namespaceURI===ns&&e.localName==="tcPr");
            if(!pr){pr=doc.createElementNS(ns,"w:tcPr");cell.prepend(pr);}pr.append(doc.createElementNS(ns,"w:noWrap"));
          }
        });
        for (const [index, entry] of entries.entries()) {
          const clone = row.cloneNode(true) as Element;
          for (const element of [clone,...Array.from(clone.getElementsByTagName("*"))]) {
            element.removeAttributeNS("http://schemas.microsoft.com/office/word/2010/wordml","paraId");
            element.removeAttributeNS("http://schemas.microsoft.com/office/word/2010/wordml","textId");
          }
          const item = Object.fromEntries(Object.entries({...entryValues(entry),number:String(index+1)}).map(([key,value]) => [`item.${key}`,value]));
          for (const paragraph of paragraphs(clone)) { replaceParagraph(paragraph, {...common,...item}); filled.add(paragraph); }
          row.parentNode!.insertBefore(clone,row);
        }
        if(mode === "register") {
          const table=row.parentElement!;
          if(!summarized.has(table)&&!/\{\{\s*(totalIncome|totalExpense|totalAmount|netAmount)\s*\}\}/.test(text(table))){
            const summary=row.cloneNode(true) as Element;
            const values:Record<string,string>=Object.fromEntries(itemFields.map(field=>[`item.${field}`,""]));
            values["item.balance"]=closingBalance;values["item.income"]=money(totals.income);values["item.expense"]=money(totals.expense);values["item.amount"]=money(totals.income+totals.expense);
            const firstCell=Array.from(summary.children).find(child=>child.namespaceURI===ns&&child.localName==="tc");
            const firstToken=firstCell&&[...text(firstCell).matchAll(tokenPattern)].find(match=>match[1].startsWith("item."));
            if(firstToken&&!['item.income','item.expense','item.amount'].includes(firstToken[1]))values[firstToken[1]]="รวมทั้งสิ้น";
            else values["item.description"]="รวมทั้งสิ้น";
            for(const element of [summary,...Array.from(summary.getElementsByTagName("*"))]){element.removeAttributeNS("http://schemas.microsoft.com/office/word/2010/wordml","paraId");element.removeAttributeNS("http://schemas.microsoft.com/office/word/2010/wordml","textId");}
            for(const p of paragraphs(summary)){replaceParagraph(p,{...common,...values});filled.add(p);}
            table.insertBefore(summary,row);summarized.add(table);
          }
        }
        row.remove();
      }
    }
    for (const paragraph of paragraphs(doc)) if (!filled.has(paragraph)) replaceParagraph(paragraph,common);
    // Real Word line breaks; newlines in transaction data must not disappear.
    for (const node of Array.from(doc.getElementsByTagNameNS(ns,"t"))) {
      if (!(node.textContent || "").includes("\n")) continue;
      const fragment = doc.createDocumentFragment();
      (node.textContent || "").split(/\r?\n/).forEach((line,index) => {if(index)fragment.appendChild(doc.createElementNS(ns,"w:br"));const t=doc.createElementNS(ns,"w:t");t.setAttribute("xml:space","preserve");t.textContent=line;fragment.appendChild(t);});
      node.replaceWith(fragment);
    }
    zip.file(part.name,new XMLSerializer().serializeToString(doc));
  }
  return zip.generateAsync({type:"uint8array"});
}
