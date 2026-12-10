import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
const actor={uid:"real-member",name:"ครูผู้บันทึก",email:"teacher@example.test"};
const activity={actor,at:"2026-11-23T18:30:00Z",kind:"balance"};
const row={name:"เงินรายหัว",cash:0,bank:100,government:0,note:"",lastActivity:activity};
const user={uid:"member",getIdToken:async()=>"test-only-token"};
let puts=[], historyResult={events:[],next:"older-01"},lastGet;
globalThis.__historyAxios={
 async get(url,options){lastGet={url,options};return {data:url.includes("historyDate")?historyResult:[{date:"2026-11-24",rows:[row],version:"v1"}]};},
 async put(url,data,options){puts.push({url,data,options});return {data:{versions:Object.fromEntries(data.reports.map(report=>[report.date,"v2"])),reports:data.reports.map(report=>({...report,rows:report.rows.map(value=>({...value,lastActivity:activity}))}))}};}
};
async function moduleAt(path){
 let js=ts.transpileModule(fs.readFileSync(new URL(path,import.meta.url),"utf8"),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
 js=js.replace('import axios from "axios";','const axios = globalThis.__historyAxios;')
 .replace(/import \{ activeDataVersion \} from [^;]+;/,'const activeDataVersion = () => 3;')
 .replace(/import \{ projectRemark \} from [^;]+;/,'const projectRemark = value => value;')
 .replace(/import \{ projectNameError, ProjectInputError \} from [^;]+;/,'const projectNameError = () => ""; class ProjectInputError extends Error {}')
 .replaceAll('import.meta.env.VITE_API_URL','""');
 return import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));
}
const reports=await moduleAt("../src/config/services/budget-reports.service.ts");
const history=await moduleAt("../src/config/services/budget-history.service.ts");
const {budgetActivityTime}=await moduleAt("../src/modules/schoolFinance/const/budgetHistory.ts");
test("loads real attribution, excludes client attribution from writes and applies server response",async()=>{
 const loaded=await reports.loadBudgetReports(user);
 assert.deepEqual(loaded[0].rows[0].lastActivity,activity);
 loaded[0].rows[0].lastActivity={...activity,actor:{...actor,uid:"forged"}};
 await reports.saveBudgetReports(user,loaded);
 assert.equal(puts[0].data.reports[0].rows[0].lastActivity,undefined);
 assert.equal(puts[0].data.reports[0].expectedVersion,"v1");
 assert.equal(loaded[0].rows[0].lastActivity.actor.uid,"real-member");
 assert.equal(puts[0].options.headers["X-Data-Version"],"3");
});
test("large imports use bounded transactions so balance and history fit in one commit",async()=>{
 puts=[];
 const many=Array.from({length:101},(_,index)=>({date:new Date(Date.UTC(2026,0,index+1)).toISOString().slice(0,10),rows:[{...row}]}));
 await reports.saveBudgetReports(user,many);
 assert.deepEqual(puts.map(call=>call.data.reports.length),[50,50,1]);
});
test("history loads on demand with row, school scope, cursor and a fresh request",async()=>{
 const page=await history.loadBudgetHistory(user,"2026-11-24",2,"older-01","target");
 const url=new URL(lastGet.url,"http://localhost");
 assert.equal(url.searchParams.get("row"),"2");assert.equal(url.searchParams.get("viewAsUid"),"target");assert.equal(url.searchParams.get("cursor"),"older-01");
 assert.equal(lastGet.options.thaiTeacherFresh,true);assert.equal(page.next,"older-01");
 historyResult=[];
 await assert.rejects(history.loadBudgetHistory(user,"2026-11-24",2),/budget_history_backend_outdated/);
});
test("history shows Thailand time even when the UTC date is the previous day",()=>{
 assert.match(budgetActivityTime(activity.at),/24.*2569.*01:30:00/);
 assert.equal(budgetActivityTime(),"—");assert.equal(budgetActivityTime("bad"),"—");
});

const linkSource=fs.readFileSync(new URL("../src/modules/schoolFinance/const/budgetTransactionLink.ts",import.meta.url),"utf8");
const linkJs=ts.transpileModule(linkSource,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {budgetTransactionLink}=await import("data:text/javascript;base64,"+Buffer.from(linkJs).toString("base64"));
test("project transactions link directly to their project, retaining report date and fund category",()=>{
 const value=budgetTransactionLink({...row,lastActivity:{...activity,kind:"project_expense",sourceId:"project-1"}},"2026-11-24");
 const target=new URL(value,"http://localhost");
 assert.equal(target.pathname,"/finance/projects");
 assert.equal(target.searchParams.get("projectId"),"project-1");
 assert.equal(target.searchParams.get("sourceDate"),"2026-11-24");
 assert.equal(target.searchParams.get("sourceCategory"),row.name);
});
test("legacy project remarks route to filtered projects without inventing a project ID",()=>{
 for(const note of ["กิจกรรม: กิจกรรมจัดซื้อวัสดุและอุปกรณ์สำนักงาน · อุปกรณ์สำนักงาน","โครงการ: พัฒนางาน · กิจกรรม: ซื้อวัสดุ"]){
  const target=new URL(budgetTransactionLink({...row,lastActivity:undefined,note},"2026-11-24"),"http://localhost");
  assert.equal(target.pathname,"/finance/projects");assert.equal(target.searchParams.has("projectId"),false);
 }
});
test("loan and cashbook links retain the real source record ID",()=>{
 for(const kind of ["loan_approval","loan_repayment"]){
  const target=new URL(budgetTransactionLink({...row,lastActivity:{...activity,kind,sourceId:"loan-1"}},"2026-11-24"),"http://localhost");
  assert.equal(target.pathname,"/finance/loan-contracts");assert.equal(target.searchParams.get("loanId"),"loan-1");
 }
 const target=new URL(budgetTransactionLink({...row,lastActivity:{...activity,kind:"cashbook",sourceId:"entry-1"}},"2026-11-24"),"http://localhost");
 assert.equal(target.pathname,"/finance/income-expense");assert.equal(target.searchParams.get("entryId"),"entry-1");
 assert.equal(budgetTransactionLink(row,"2026-11-24"),null);
});

const projectApi=await moduleAt("../src/config/services/projects.service.ts");
const cashbookApi=await moduleAt("../src/config/services/cashbook.service.ts");
test("project save returns server Google attribution for immediate display",async()=>{
 const previousPut=globalThis.__historyAxios.put;
 globalThis.__historyAxios.put=async()=>({data:{version:"project-v2",data:JSON.stringify({id:"p1",name:"โครงการ",expenses:[{id:"pexp_p1_a1_e1",createdBy:actor,updatedBy:actor,createdAt:activity.at,updatedAt:activity.at}]})}});
 try {
  const result=await projectApi.saveProjectExpense(user,{id:"p1",version:"v1"},{id:"pexp_p1_a1_e1",createdBy:{uid:"forged"}});
  assert.equal(result.project.version,"project-v2");assert.deepEqual(result.expenses[0].createdBy,actor);
  assert.equal(result.expenses[0].createdAt,activity.at);
 } finally {globalThis.__historyAxios.put=previousPut;}
});
test("cashbook save does not send client supplied creator or editor",async()=>{
 const previousPut=globalThis.__historyAxios.put;
 let sent;
 globalThis.__historyAxios.put=async(_url,data)=>{sent=data;return {data:{...data.entry,version:"v2",createdBy:actor,updatedBy:actor,createdAt:activity.at,updatedAt:activity.at}};};
 try {
  const saved=await cashbookApi.saveCashbookEntry(user,{id:"entry-1",date:"2026-11-24",kind:"expense",category:"เงินรายหัว",account:"bank",amount:99,description:"ซื้อวัสดุ",createdBy:{uid:"forged"},updatedBy:{uid:"forged"}});
  assert.equal(sent.entry.createdBy,undefined);assert.equal(sent.entry.updatedBy,undefined);
  assert.deepEqual(saved.createdBy,actor);
 } finally {globalThis.__historyAxios.put=previousPut;}
});

test("direct overview edits and rows with no transaction source have no history link",()=>{
 assert.equal(budgetTransactionLink({...row,lastActivity:undefined},"2026-11-24"),null);
 assert.equal(budgetTransactionLink({...row,lastActivity:activity,note:"กิจกรรม: รายการเก่า"},"2026-11-24"),null);
 assert.equal(budgetTransactionLink({...row,group:true,lastActivity:{...activity,kind:"project_expense",sourceId:"p1"}},"2026-11-24"),null);
});
