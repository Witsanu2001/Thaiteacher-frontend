import {appendActivityPhotoPages,type ActivityPhoto,type ActivityPhotoLayout} from "./activityPhotos";
import {assessmentItems,assessmentScores,type AssessmentAnswer} from "./projectAssessment";
import type {SchoolProject} from "./projectModel";
import {projectBudget,projectExpenseId} from "./projectModel";
import type {ProjectExpense} from "../../../config/services/projects.service";
import {docxFileName} from "../../report-form/const/docxDraft";
import {thaiDate} from "../../../shared/funtion/thaiDate";
export type ActivityReportResult={indicator?:string;expense?:string;achieved?:string;notAchieved?:string;note?:string};
export function recordedActivityExpense(expenses:ProjectExpense[],projectId:string,activityId:string):number|undefined{
 const rows=expenses.filter(e=>e.id.startsWith(projectExpenseId(projectId,activityId)));
 return rows.length?rows.reduce((sum,e)=>sum+e.amount,0):undefined;
}
export type ScheduleStatus="on_plan"|"early"|"late";
export type BudgetStatus="on_plan"|"under"|"over";
export type ProjectReportDetails=ReportChoices & {activityPhotoLayouts?:Record<string,ActivityPhotoLayout>;activityPhotos?:Record<string,ActivityPhoto[]>;reportDate?:string;memoNumber?:string;province?:string;reporterPosition?:string;director?:string;nationalStrategy?:string;goals?:string;areaPolicy?:string;projectType?:string;objectives?:string;status?:""|"completed"|"in_progress"|"not_started";actualPeriod?:string;scheduleResult?:string;participants?:string;implementationSteps?:string;quantitativeIndicators?:string;qualitativeIndicators?:string;overallResult?:string;recommendations?:string;strengths?:string;weaknesses?:string;activityResults?:Record<string,ActivityReportResult>};
export type ReportChoices={choiceSelections?:Record<string,string[]>;plannedStartMonth?:string;plannedEndMonth?:string;actualStartMonth?:string;actualStartDate?:string;actualEndMonth?:string;assessment?:Record<string,AssessmentAnswer>;reportOwner?:string;reportDepartment?:string;scheduleStatus?:ScheduleStatus;scheduleReason?:string;actualExpense?:string;budgetStatus?:BudgetStatus};
export function scheduleStatusFor(plannedStart?:string,plannedEnd?:string,actualStart?:string,actualEnd?:string):ScheduleStatus|undefined{
 if(!plannedStart||!plannedEnd||!actualStart||!actualEnd)return undefined;
 if(![plannedStart,plannedEnd,actualStart,actualEnd].every(month=>/^\d{4}-(0[1-9]|1[0-2])$/.test(month))||plannedStart>plannedEnd||actualStart>actualEnd)return undefined;
 return actualEnd===plannedEnd?"on_plan":actualEnd<plannedEnd?"early":"late";
}
export const budgetStatusFor=(planned:number,spent:number):BudgetStatus=>spent===planned?"on_plan":spent<planned?"under":"over";
export const projectReportSections=[
 ["nationalStrategy","สนองยุทธศาสตร์ชาติ"],["goals","เป้าประสงค์"],["areaPolicy","นโยบายสำนักงานเขตพื้นที่"],["objectives","1. วัตถุประสงค์"],["actualPeriod","3. ระยะเวลาดำเนินการจริง"],["participants","4. บุคคลที่เกี่ยวข้อง"],["implementationSteps","5. ขั้นตอนการดำเนินงาน"],["quantitativeIndicators","7.1 ตัวชี้วัดเชิงปริมาณ"],["qualitativeIndicators","7.2 ตัวชี้วัดเชิงคุณภาพ"],["overallResult","9. สรุปผลการประเมินโดยรวม"],["recommendations","10. ข้อเสนอแนะ"],["strengths","11. จุดเด่น"],["weaknesses","12. จุดด้อย"]
] as const;
export const projectReportFileName=(name:string)=>docxFileName(`รายงาน${name.trim()||"โครงการ"}`);
export function projectReportError(details:ProjectReportDetails){
 for(const month of [details.plannedStartMonth,details.plannedEndMonth])if(month&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return "เดือนตามแผนไม่ถูกต้อง";
 if(details.plannedStartMonth&&details.plannedEndMonth&&details.plannedStartMonth>details.plannedEndMonth)return "เดือนสิ้นสุดตามแผนต้องไม่อยู่ก่อนเดือนเริ่มต้นตามแผน";
 if(details.actualStartDate){const date=new Date(`${details.actualStartDate}T00:00:00Z`);if(!/^\d{4}-\d{2}-\d{2}$/.test(details.actualStartDate)||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==details.actualStartDate)return "วันที่เริ่มดำเนินการไม่ถูกต้อง";}
 if(details.actualEndMonth&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(details.actualEndMonth))return "เดือนสิ้นสุดไม่ถูกต้อง";
 if(details.actualStartMonth&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(details.actualStartMonth))return "เดือนเริ่มต้นไม่ถูกต้อง";
 const startMonth=details.actualStartMonth||details.actualStartDate?.slice(0,7);
 if(startMonth&&details.actualEndMonth&&startMonth>details.actualEndMonth)return "เดือนสิ้นสุดต้องไม่อยู่ก่อนเดือนเริ่มต้น";
 if(details.actualExpense!==undefined&&details.actualExpense!==""&&(!Number.isFinite(Number(details.actualExpense))||Number(details.actualExpense)<0))return "งบประมาณที่ใช้จริงต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป";
 for(const [id] of assessmentItems){const score=details.assessment?.[id]?.score;if(score!==undefined&&(!Number.isInteger(score)||score<0||score>4))return "คะแนนประเมินต้องเป็นจำนวนเต็ม 0–4 หรือเว้นว่าง";}
 for(const result of Object.values(details.activityResults||{})){
  if(result.expense!==undefined&&result.expense!==""&&(!Number.isFinite(Number(result.expense))||Number(result.expense)<0))return "งบประมาณที่ใช้ดำเนินโครงการต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป";
  for(const value of [result.achieved,result.notAchieved])if(value!==undefined&&value!==""&&(!Number.isFinite(Number(value))||Number(value)<0||Number(value)>100))return "ผลการดำเนินงานต้องเป็นร้อยละ 0–100 หรือเว้นว่าง";
  if(result.achieved&&result.notAchieved&&Number(result.achieved)+Number(result.notAchieved)>100)return "ผลบรรลุและไม่บรรลุเป้าหมายรวมกันต้องไม่เกินร้อยละ 100";
 }
 for(const layout of Object.values(details.activityPhotoLayouts||{}))if(!Number.isInteger(layout.count)||layout.count<1||layout.count>6||!Number.isInteger(layout.columns)||layout.columns<1||layout.columns>3||layout.columns>layout.count)return "รูปแบบภาพกิจกรรมไม่ถูกต้อง";
 for(const photos of Object.values(details.activityPhotos||{})){
  if(photos.length>6)return "แต่ละกิจกรรมเพิ่มได้ไม่เกิน 6 ภาพ";
  if(new Set(photos.map((p,i)=>p.slot??i)).size!==photos.length||photos.some(p=>p.slot!==undefined&&(!Number.isInteger(p.slot)||p.slot<0||p.slot>5)))return "ตำแหน่งภาพกิจกรรมไม่ถูกต้อง";
  for(const p of photos)if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.src)||p.caption.length>120||!(p.width>0&&p.height>0))return "ข้อมูลภาพกิจกรรมไม่ถูกต้อง";
 }
 if(new TextEncoder().encode(JSON.stringify(details)).length>370000)return "รูปและรายละเอียดมีขนาดรวมเกินพื้นที่รายงาน กรุณาลดจำนวนภาพหรือขนาดภาพ";
 return new TextEncoder().encode(JSON.stringify({...details,activityPhotos:undefined})).length>180000?"รายละเอียดรายงานยาวเกินไป กรุณาย่อข้อความก่อนบันทึก":"";
}
const ns="http://schemas.openxmlformats.org/wordprocessingml/2006/main",blank="........................................................";
const money=(value:number)=>new Intl.NumberFormat("th-TH",{minimumFractionDigits:2,maximumFractionDigits:2}).format(value);
const text=(node:Element)=>Array.from(node.getElementsByTagNameNS(ns,"t")).map(n=>n.textContent||"").join("");
function fillParagraph(p:Element,values:Record<string,string>){
 const nodes=Array.from(p.getElementsByTagNameNS(ns,"t"));if(!nodes.length||!text(p).includes("{{"))return;
 const replace=(value:string)=>value.replace(/\{\{([\w.]+)\}\}/g,(_,key:string)=>{if(!(key in values))throw new Error(`ไม่พบข้อมูล ${key}`);return values[key];});
 const count=(value:string)=>(value.match(/\{\{[\w.]+\}\}/g)||[]).length;
 if(nodes.reduce((sum,node)=>sum+count(node.textContent||""),0)===count(text(p))){for(const node of nodes){node.textContent=replace(node.textContent||"");node.setAttribute("xml:space","preserve");}return;}
 nodes[0].textContent=text(p).replace(/\{\{([\w.]+)\}\}/g,(_,key:string)=>{if(!(key in values))throw new Error(`ไม่พบข้อมูล ${key}`);return values[key];});
 nodes[0].setAttribute("xml:space","preserve");nodes.slice(1).forEach(n=>n.textContent="");
}
export async function buildProjectReport(project:SchoolProject,school:string,expenses:ProjectExpense[],details:ProjectReportDetails,templateBytes?:Uint8Array){
 const error=projectReportError(details);if(error)throw new Error(error);
 const {default:JSZip}=await import("jszip");
 if(!templateBytes){const response=await fetch(`${import.meta.env.BASE_URL}templates/project-report-text.docx`);if(!response.ok)throw new Error("โหลดต้นแบบรายงานโครงการไม่สำเร็จ");templateBytes=new Uint8Array(await response.arrayBuffer());}
 const zip=await JSZip.loadAsync(templateBytes),xml=await zip.file("word/document.xml")?.async("string");if(!xml)throw new Error("ต้นแบบรายงานไม่ถูกต้อง");
 const doc=new DOMParser().parseFromString(xml,"application/xml");if(doc.getElementsByTagName("parsererror").length)throw new Error("อ่านต้นแบบรายงานไม่สำเร็จ");
 const planned=projectBudget(project),projectExpenses=expenses.filter(e=>e.id.startsWith(`pexp_${project.id}_`)),spent=details.actualExpense!==undefined&&details.actualExpense!==""?Number(details.actualExpense):projectExpenses.reduce((sum,e)=>sum+e.amount,0),delta=planned-spent;
 const period=(date:string)=>new Intl.DateTimeFormat("th-TH",{month:"long",year:"numeric",timeZone:"Asia/Bangkok"}).format(new Date(`${date}T05:00:00Z`));
 const values:Record<string,string>={school:school.trim()||blank,projectName:project.name,owner:(details.reportOwner??project.owner).trim()||blank,department:(details.reportDepartment??project.department).trim()||blank,fiscalYear:String(project.fiscalYear),reportDate:details.reportDate?thaiDate(details.reportDate):blank,memoNumber:details.memoNumber?.trim()||blank,province:details.province?.trim()||"",position:details.reporterPosition?.trim()||blank,director:details.director?.trim()||blank,projectType:details.projectType?.trim()||blank,plannedBudget:money(planned),actualExpense:money(spent),plannedPeriod:`${details.plannedStartMonth?period(`${details.plannedStartMonth}-01`):blank} ถึง ${details.plannedEndMonth?period(`${details.plannedEndMonth}-01`):blank}`,status:({completed:"ดำเนินการแล้วเสร็จ",in_progress:"กำลังดำเนินการ",not_started:"ยังไม่ดำเนินการ","":"ยังไม่ระบุสถานะ"})[details.status||""],budgetResult:delta===0?"ใช้จ่ายตามแผน":`${delta>0?"ใช้จ่ายต่ำกว่าแผน":"ใช้จ่ายสูงกว่าแผน"} ${money(Math.abs(delta))} บาท`};
 for(const [key,target] of [["reportOwner","owner"],["reportDepartment","department"],["reporterPosition","position"],["director","director"]] as const){const selected=details.choiceSelections?.[key];if(selected)values[target]=selected.join(" / ")||blank;}
 const province=details.province?.trim()||"";
 values.memoAgency=`${school.trim()||blank}${province?` ${province.startsWith("จังหวัด")?province:`จังหวัด${province}`}`:""}`;
 values.memoNumber=details.memoNumber?.trim()||"";
 values.memoDate=details.reportDate?new Intl.DateTimeFormat("th-TH",{day:"numeric",month:"long",year:"numeric",timeZone:"Asia/Bangkok"}).format(new Date(`${details.reportDate}T05:00:00Z`)):blank;
 const tick=(selected:boolean)=>selected?"☑":"☐";
 values.status=[["completed","ดำเนินการแล้วเสร็จ"],["in_progress","กำลังดำเนินการ"],["not_started","ยังไม่ดำเนินการ"]].map(([key,label])=>`${tick(details.status===key)} ${label}`).join("    ");
 const scheduleReason=(details.scheduleReason??details.scheduleResult)?.trim();
 const startMonth=details.actualStartMonth||details.actualStartDate?.slice(0,7);
 const schedule=scheduleStatusFor(details.plannedStartMonth,details.plannedEndMonth,startMonth,details.actualEndMonth);
 values.scheduleOnPlan=`${tick(schedule==="on_plan")} ตามแผน`;
 values.scheduleEarly=`${tick(schedule==="early")} เร็วกว่าแผน`;
 values.scheduleLate=`${tick(schedule==="late")} ช้ากว่าแผน  เพราะ${scheduleReason?` ${scheduleReason}`:blank}`;
 values.scheduleResult=[values.scheduleOnPlan,values.scheduleEarly,values.scheduleLate].join("\n");
 const budgetStatus=budgetStatusFor(planned,spent);
 values.budgetResult=[["on_plan","ตามแผน"],["under","ต่ำกว่าแผน"],["over","สูงกว่าแผน"]].map(([key,label])=>`${tick(budgetStatus===key)} ${label}${key!=="on_plan"&&budgetStatus===key?` ${money(Math.abs(delta))} บาท`:""}`).join("    ");
 for(const [key] of projectReportSections)values[key]=details[key]?.trim()||blank;
 if(startMonth||details.actualEndMonth){const format=(month:string)=>new Intl.DateTimeFormat("th-TH",{month:"long",year:"numeric",timeZone:"Asia/Bangkok"}).format(new Date(`${month}-01T05:00:00Z`));values.actualPeriod=`${startMonth?format(startMonth):blank} ถึง ${details.actualEndMonth?format(details.actualEndMonth):blank}`;}
 const prototype=Array.from(doc.getElementsByTagNameNS(ns,"tr")).find(row=>text(row).includes("{{activity.name}}"));if(!prototype)throw new Error("ต้นแบบไม่มีตารางกิจกรรม");
 const activities=project.activities.length?project.activities:[{id:"",name:"ยังไม่ระบุกิจกรรม",allocations:[]}];
 for(const [index,activity] of activities.entries()){
  const row=prototype.cloneNode(true) as Element,result=details.activityResults?.[activity.id]||{};
  const activityExpense=recordedActivityExpense(projectExpenses,project.id,activity.id)??(result.expense!==undefined&&result.expense!==""?Number(result.expense):0);
  const rowValues={...values,"activity.name":`${index+1}.\u00a0${activity.name.trim()}`,"activity.indicator":result.indicator?.trim()||blank,"activity.expense":activityExpense===0?"-":money(activityExpense),"activity.achieved":result.achieved||"","activity.notAchieved":result.notAchieved?.trim()||"0","activity.note":result.note?.trim()||""};
  for(const p of Array.from(row.getElementsByTagNameNS(ns,"p")))fillParagraph(p,rowValues);
  prototype.parentNode!.insertBefore(row,prototype);
 }
 prototype.remove();
 // Each policy starts on the value tab; wrapped text returns to the left margin.
 const policyParagraph=Array.from(doc.getElementsByTagNameNS(ns,"p")).find(p=>text(p)==="{{areaPolicy}}");
 if(policyParagraph){
  const policies=values.areaPolicy.split(/\n(?=\s*นโยบายที่\s*[0-9๐-๙]+)/).map(value=>value.replace(/\s+/g," ").trim()).filter(Boolean);
  for(const policy of policies){
   const p=policyParagraph.cloneNode(true) as Element;
   const sourceRun=p.getElementsByTagNameNS(ns,"r")[0];
   const sourceProperties=sourceRun?.getElementsByTagNameNS(ns,"rPr")[0]?.cloneNode(true);
   for(const child of Array.from(p.children))if(child.localName!=="pPr")child.remove();
   const prefix=policy.match(/^นโยบายที่\s*[0-9๐-๙]+/u)?.[0];
   for(const [value,bold] of (prefix?[[prefix,true],[policy.slice(prefix.length),false]]:[[policy,false]]) as [string,boolean][]){
    const run=doc.createElementNS(ns,"w:r"),properties=sourceProperties?.cloneNode(true) as Element||doc.createElementNS(ns,"w:rPr");
    for(const tag of ["b","bCs"]){for(const old of Array.from(properties.getElementsByTagNameNS(ns,tag)))old.remove();const flag=doc.createElementNS(ns,`w:${tag}`);flag.setAttributeNS(ns,"w:val",bold?"1":"0");properties.append(flag);}
    const t=doc.createElementNS(ns,"w:t");t.setAttribute("xml:space","preserve");t.textContent=value;run.append(properties,t);p.append(run);
   }
   policyParagraph.parentNode!.insertBefore(p,policyParagraph);
  }
  policyParagraph.remove();
 }
 for(const p of Array.from(doc.getElementsByTagNameNS(ns,"p")))fillParagraph(p,values);
 const assessmentTable=Array.from(doc.getElementsByTagNameNS(ns,"tbl")).find(table=>text(table).includes("ระดับคุณภาพการปฏิบัติงาน"));
 if(!assessmentTable)throw new Error("ต้นแบบไม่มีแบบประเมินโครงการ");
 const assessmentRows=Array.from(assessmentTable.getElementsByTagNameNS(ns,"tr"));
 const cells=(row:Element)=>Array.from(row.children).filter(child=>child.namespaceURI===ns&&child.localName==="tc");
 function setCell(cell:Element,value:string,center=false){
  let p=cell.getElementsByTagNameNS(ns,"p")[0];if(!p){p=doc.createElementNS(ns,"w:p");cell.append(p);}
  for(const other of Array.from(cell.getElementsByTagNameNS(ns,"p")))if(other!==p)other.remove();
  for(const child of Array.from(p.children))if(child.localName!=="pPr")child.remove();
  let pr=p.getElementsByTagNameNS(ns,"pPr")[0];if(!pr){pr=doc.createElementNS(ns,"w:pPr");p.prepend(pr);}
  for(const jc of Array.from(pr.getElementsByTagNameNS(ns,"jc")))jc.remove();
  const jc=doc.createElementNS(ns,"w:jc");jc.setAttributeNS(ns,"w:val",center?"center":"left");pr.append(jc);
  const run=doc.createElementNS(ns,"w:r"),rp=doc.createElementNS(ns,"w:rPr"),font=doc.createElementNS(ns,"w:rFonts"),size=doc.createElementNS(ns,"w:sz"),t=doc.createElementNS(ns,"w:t");
  for(const attr of ["ascii","hAnsi","eastAsia","cs"])font.setAttributeNS(ns,`w:${attr}`,value==="✓"?"Wingdings":"TH SarabunPSK");
  size.setAttributeNS(ns,"w:val","28");rp.append(font,size);run.append(rp);
  if(value==="✓"){const symbol=doc.createElementNS(ns,"w:sym");symbol.setAttributeNS(ns,"w:font","Wingdings");symbol.setAttributeNS(ns,"w:char","F0FC");run.append(symbol);}
  else{t.textContent=value;t.setAttribute("xml:space","preserve");run.append(t);}
  p.append(run);
 }
 const answers=assessmentItems.map(([id])=>details.assessment?.[id]).filter(answer=>answer?.score!==undefined);
 for(const [id] of assessmentItems){
  const row=assessmentRows.find(row=>text(cells(row)[0]).trim().startsWith(`${id} `));
  if(!row)throw new Error(`ต้นแบบไม่มีข้อประเมิน ${id}`);
  const rowCells=cells(row),answer=details.assessment?.[id];
  for(const [index,score] of assessmentScores.entries())setCell(rowCells[index+1],answer?.score===score?"✓":"",true);
  setCell(rowCells[6],answer?.note?.trim()||"");
 }
 const sumRow=assessmentRows.find(row=>text(cells(row)[0]).includes("รวมระดับคุณภาพ")),averageRow=assessmentRows.find(row=>text(cells(row)[0]).trim().startsWith("ระดับคุณภาพ"));
 const totalScore=answers.reduce((sum,answer)=>sum+(answer?.score??0),0);
 for(const [row,label,value] of [[sumRow,"รวมระดับคุณภาพ",answers.length?String(totalScore):""],[averageRow,"ระดับคุณภาพรวมทั้งสิ้น",answers.length?String(Number((totalScore/answers.length).toFixed(2))):""]] as const){
  if(!row)continue;
  const rowCells=cells(row);setCell(rowCells[0],label);
  for(let index=1;index<rowCells.length;index++)setCell(rowCells[index],index===1?value:"",true);
 }
 for(const node of Array.from(doc.getElementsByTagNameNS(ns,"t"))){if(!(node.textContent||"").includes("\n"))continue;const fragment=doc.createDocumentFragment();node.textContent!.split(/\r?\n/).forEach((line,index)=>{if(index)fragment.append(doc.createElementNS(ns,"w:br"));const t=doc.createElementNS(ns,"w:t");t.setAttribute("xml:space","preserve");t.textContent=line;fragment.append(t);});node.replaceWith(fragment);}
 // Use the reference document's native Word checkbox symbols in sections 2, 3 and 6.
 for(const run of Array.from(doc.getElementsByTagNameNS(ns,"r"))){
  if(!/[☑☐]/.test(text(run)))continue;
  const fragment=doc.createDocumentFragment(),properties=run.getElementsByTagNameNS(ns,"rPr")[0];
  for(const child of Array.from(run.children)){
   if(child.localName==="rPr")continue;
   const parts=child.localName==="t"?(child.textContent||"").split(/([☑☐])/).filter(Boolean):[null];
   for(const part of parts){
    const replacement=doc.createElementNS(ns,"w:r"),rp=properties?.cloneNode(true) as Element||doc.createElementNS(ns,"w:rPr");replacement.append(rp);
    if(part==="☑"||part==="☐"){
     for(const old of Array.from(rp.getElementsByTagNameNS(ns,"rFonts")))old.remove();
     const family="Wingdings 2";
     const font=doc.createElementNS(ns,"w:rFonts");for(const attr of ["ascii","hAnsi","eastAsia","cs"])font.setAttributeNS(ns,`w:${attr}`,family);rp.prepend(font);
     const symbol=doc.createElementNS(ns,"w:sym");symbol.setAttributeNS(ns,"w:font",family);symbol.setAttributeNS(ns,"w:char",part==="☑"?"F052":"F0A3");replacement.append(symbol);
    }else if(part!==null){const t=doc.createElementNS(ns,"w:t");t.setAttribute("xml:space","preserve");t.textContent=part;replacement.append(t);}
    else replacement.append(child.cloneNode(true));
    fragment.append(replacement);
   }
  }
  run.replaceWith(fragment);
 }
 if(details.activityPhotos)await appendActivityPhotoPages(zip,doc,project,details.activityPhotos,details.activityPhotoLayouts);
 zip.file("word/document.xml",new XMLSerializer().serializeToString(doc));return zip.generateAsync({type:"uint8array"});
}







