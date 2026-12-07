import JSZip from "jszip";
import {cashbookColumnField} from "./normalizeCashbookDocument";
const W="http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const children=(e:Element,n:string)=>Array.from(e.children).filter(c=>c.namespaceURI===W&&c.localName===n);
const nodes=(e:Element)=>Array.from(e.getElementsByTagNameNS(W,"t"));
const text=(e:Element)=>nodes(e).map(t=>t.textContent||"").join("");
const paragraphs=(e:Document|Element)=>Array.from(e.getElementsByTagNameNS(W,"p"));
const pattern=/\{\{\s*([A-Za-z][A-Za-z0-9.]*)\s*\}\}/g;
const parse=(s:string)=>{const d=new DOMParser().parseFromString(s,"application/xml");if(d.getElementsByTagName("parsererror").length)throw new Error("อ่านเอกสารที่แก้ไขไม่สำเร็จ");return d;};
function replace(p:Element,start:number,end:number,value:string){let offset=0;for(const t of nodes(p)){const s=t.textContent||"",next=offset+s.length;if(next>start&&offset<end)t.textContent=s.slice(0,Math.max(0,start-offset))+(offset<=start?value:"")+s.slice(Math.max(0,end-offset));offset=next;}}
function setCell(cell:Element,value:string){const ps=paragraphs(cell),first=ps[0];if(!first)throw new Error("โครงสร้างเซลล์ถูกเปลี่ยน กรุณาตรวจตาราง");const ts=nodes(first);if(!ts.length){const r=cell.ownerDocument.createElementNS(W,"w:r"),t=cell.ownerDocument.createElementNS(W,"w:t");t.textContent=value;r.append(t);first.append(r);}else{ts[0].textContent=value;ts.slice(1).forEach(t=>t.textContent="");}ps.slice(1).forEach(p=>p.remove());for(const br of Array.from(first.getElementsByTagNameNS(W,"br")))br.remove();}
/** Convert the edited, filled sample back into a dynamic template, retaining edited formatting. */
export async function restoreCashbookTemplate(raw:Uint8Array,filled:Uint8Array,edited:Uint8Array){
 const [source,baseline,result]=await Promise.all([JSZip.loadAsync(raw),JSZip.loadAsync(filled),JSZip.loadAsync(edited)]);
 for(const part of Object.values(source.files).filter(f=>/^word\/(document|header\d+|footer\d+)\.xml$/.test(f.name))){
  const old=baseline.file(part.name),next=result.file(part.name);if(!old||!next)throw new Error("โครงสร้างส่วนหัวหรือท้ายเอกสารถูกเปลี่ยน กรุณาใช้โหมดขั้นสูง");
  const a=parse(await part.async("string")),b=parse(await old.async("string")),c=parse(await next.async("string"));
  const at=Array.from(a.getElementsByTagNameNS(W,"tbl")),bt=Array.from(b.getElementsByTagNameNS(W,"tbl")),ct=Array.from(c.getElementsByTagNameNS(W,"tbl"));
  const repetitive=new Set<Element>();
  for(let i=0;i<at.length;i++){
   const ar=children(at[i],"tr"),index=ar.findIndex(r=>/\{\{\s*item\./.test(text(r)));if(index<0)continue;
   if(!bt[i]||!ct[i])throw new Error("ตารางข้อมูลถูกลบ กรุณาตรวจเอกสารก่อนบันทึก");
   const br=children(bt[i],"tr"),cr=children(ct[i],"tr");
   const hasSummary=ar.some(r=>/รวมทั้งสิ้น|ยอดรวม|\{\{\s*total/.test(text(r)));
   const count=br.length-ar.length+1-(hasSummary?0:1);
   if(count<1||cr.length!==br.length)throw new Error("จำนวนแถวตารางเปลี่ยน กรุณาแก้โครงสร้างตารางในโหมดขั้นสูง");
   const originalCells=children(ar[index],"tc"),cells=children(cr[index],"tc");
   if(cells.length!==originalCells.length)throw new Error("จำนวนคอลัมน์เปลี่ยน กรุณาแก้คอลัมน์ในโหมดขั้นสูง");
   cells.forEach((cell,col)=>{const value=text(originalCells[col]);if(/\{\{/.test(value))setCell(cell,value);});
   for(let j=1;j<count;j++)cr[index+j].remove();
   // Preserve edited totals, including merged labels and cell formatting.
   const footer=cr[index+count];
   if(!hasSummary&&footer&&/รวมทั้งสิ้น/.test(text(footer))){
    const headers=children(ar[0],"tc");let column=0;
    for(const cell of children(footer,"tc")){
     if(!headers[column]||!originalCells[column])throw new Error("คอลัมน์ยอดรวมเปลี่ยน กรุณาตรวจรูปแบบตาราง");
     const field=cashbookColumnField(text(headers[column]))||/\{\{\s*item\.(\w+)/.exec(text(originalCells[column]))?.[1];
     const token=({income:"totalIncome",expense:"totalExpense",balance:"closingBalance",amount:"totalAmount"} as Record<string,string>)[field||""];
     if(token)setCell(cell,`{{${token}}}`);
     const span=cell.getElementsByTagNameNS(W,"gridSpan")[0];column+=Number(span?.getAttributeNS(W,"val")||1);
    }
   }
   if(hasSummary){for(let j=index+1;j<ar.length;j++){
    const oldCells=children(ar[j],"tc"),newRow=cr[j+count-1];if(!newRow)continue;
    const newCells=children(newRow,"tc");oldCells.forEach((cell,k)=>{if(/\{\{/.test(text(cell))&&newCells[k])setCell(newCells[k],text(cell));});
   }}
   repetitive.add(at[i]);
  }
  // Outside repeated tables, restore dynamic fields only, preserving typed prose.
  const outside=(d:Document)=>paragraphs(d).filter(p=>!Array.from(d.getElementsByTagNameNS(W,"tbl")).some(t=>t.contains(p)));
  const ap=outside(a),bp=outside(b),cp=outside(c);
  if(ap.length!==bp.length)throw new Error("โครงสร้างต้นแบบไม่ตรงกับตัวอย่าง กรุณาเปิดใหม่");
  const locations:{p:Element;start:number;end:number}[]=[];
  let offset=0;for(const p of cp){const value=text(p);locations.push({p,start:offset,end:offset+value.length});offset+=value.length+1;}
  const current=cp.map(text).join("\n");
  const edits:{start:number;end:number;value:string}[]=[];
  const escape=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const restoredKeys=new Set<string>();
  for(let i=0;i<ap.length;i++){
   const original=text(ap[i]),tokens=[...original.matchAll(pattern)];if(!tokens.length)continue;
   let previous=0,regex="^";for(const token of tokens){regex+=escape(original.slice(previous,token.index))+"([\\s\\S]*?)";previous=token.index!+token[0].length;}regex+=escape(original.slice(previous))+"$";
   const values=new RegExp(regex).exec(text(bp[i]));if(!values)throw new Error("อ่านช่องข้อมูลต้นแบบไม่สำเร็จ ร่างที่แก้ยังอยู่ในเครื่อง");
   tokens.forEach((token,k)=>{
    const value=values[k+1];if(!value)return;
    let needle=escape(value).replace(/\s+/g,"\\s*");
    if(/^[0-9.,]+$/.test(value))needle=`(?<![0-9])${needle}(?![0-9])`;
    const matches=[...current.matchAll(new RegExp(needle,"g"))];
    const found=matches.find(match=>!edits.some(edit=>edit.start<match.index!+match[0].length&&edit.end>match.index!));
    if(!found){
     // Removing a duplicate heading must not require its repeated field to survive.
     if(restoredKeys.has(token[1]))return;
     const label=({school:"ชื่อโรงเรียน",startDate:"วันที่เริ่มต้น",endDate:"วันที่สิ้นสุด",period:"ช่วงวันที่",fiscalYear:"ปีงบประมาณ"} as Record<string,string>)[token[1]]||"ช่องข้อมูล";
     throw new Error(`จับคู่${label}ไม่สำเร็จ กรุณาคงค่าข้อมูลอัตโนมัติไว้ หรือแก้ผ่านตัวกรอง ข้อความที่แก้ยังอยู่ในเครื่อง`);
    }
    edits.push({start:found.index!,end:found.index!+found[0].length,value:token[0]});restoredKeys.add(token[1]);
   });
  }
  // Locate values across the edited document, rather than requiring the original
  // paragraph index. Inserted paragraphs, line breaks and moved text remain intact.
  edits.sort((a,b)=>b.start-a.start).forEach(edit=>{
   const spans=locations.filter(item=>item.end>edit.start&&item.start<edit.end);
   for(let j=spans.length-1;j>=0;j--){const item=spans[j];replace(item.p,Math.max(0,edit.start-item.start),Math.min(item.end-item.start,edit.end-item.start),j===0?edit.value:"");}
  });
  // Single-record tables have no repetition: preserve their original token cells.
  if(!repetitive.size){at.forEach((table,i)=>{if(!ct[i])throw new Error("ตารางต้นแบบถูกลบ");const ac=Array.from(table.getElementsByTagNameNS(W,"tc")),cc=Array.from(ct[i].getElementsByTagNameNS(W,"tc"));if(ac.length!==cc.length)throw new Error("โครงสร้างตารางเปลี่ยน กรุณาใช้โหมดขั้นสูง");ac.forEach((cell,j)=>{if(/\{\{/.test(text(cell)))setCell(cc[j],text(cell));});});}
  result.file(part.name,new XMLSerializer().serializeToString(c));
 }
 return result.generateAsync({type:"uint8array",compression:"DEFLATE"});
}
