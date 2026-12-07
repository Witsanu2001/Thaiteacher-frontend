import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import ts from 'typescript';
const source=ts.transpileModule(fs.readFileSync('src/modules/schoolFinance/const/reportTemplate.ts','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {insertTemplateRow,moveTemplateRow,templateRows,applyReportTemplate,restoreMissingOtherRows}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const row={name:'เงินรายได้',level:1,group:false,cash:100,bank:200,government:0,note:'private',lastActivity:{at:'old',actor:{uid:'source'},kind:'balance'}};
test('structure copy excludes amounts, notes, authors and draft identities',()=>{assert.deepEqual(templateRows([{...row,sourceIndex:0}]),[{name:'เงินรายได้',level:1,group:false,cash:0,bank:0,government:0,note:''}]);});
test('changing level or name keeps existing balances and provenance',()=>{const [result]=applyReportTemplate([row],[{...templateRows([row])[0],sourceIndex:0,name:'ชื่อใหม่',level:2}]);assert.equal(result.level,2);assert.equal(result.name,'ชื่อใหม่');assert.equal(result.cash,100);assert.equal(result.bank,200);assert.equal(result.note,'private');assert.deepEqual(result.lastActivity,row.lastActivity);});
test('template changes cannot discard a funded row or turn it into a group',()=>{assert.throws(()=>applyReportTemplate([row],[]),/ยอดเงิน/);assert.throws(()=>applyReportTemplate([row],[{...row,group:true,sourceIndex:0}]),/ยอดเงิน/);});

test('legacy default templates regain missing categories without changing balances or custom templates',()=>{
 const code=fs.readFileSync('src/modules/schoolFinance/SchoolFinancePage.tsx','utf8');
 const names=[...code.slice(code.indexOf('const exampleRows:'),code.indexOf('const tourRows:')).matchAll(/name: "([^"]+)"/g)].map(match=>match[1]);
 const additions=[names[11],names[12],names[14],names[15]];
 assert.equal(additions.length,4);
 const full=names.map(name=>({name,level:1,group:name==='เงินอื่นๆ',cash:0,bank:0,government:0,note:''}));
 const old=full.filter(row=>!additions.includes(row.name));old[3]={...old[3],bank:35103.97,note:'เดิม',lastActivity:{at:'old'}};
 for(const rows of [old,old.slice(0,-2),full.filter(row=>row.name!==additions[2])]){
  const restored=restoreMissingOtherRows(rows);
  assert.equal(restored.length,19);
  assert.ok(restored.findIndex(row=>row.name==="เงินรายได้สถานศึกษา")<restored.findIndex(row=>row.name==="เงินอุดหนุนสำหรับนักเรียนพิเศษเรียนรวม"));
  assert.deepEqual(restoreMissingOtherRows(restored),restored);
  for(const row of rows)assert.deepEqual(restored.find(item=>item.name===row.name),row);
  for(const name of additions)assert.ok(restored.some(row=>row.name===name));
 }
 assert.deepEqual(restoreMissingOtherRows([{...row,name:'รายการโรงเรียนเอง'}]),[{...row,name:'รายการโรงเรียนเอง'}]);
});

test('insert and move retain source identities and original balances on save',()=>{
 const original=[{...row,name:'หนึ่ง'},{...row,name:'สอง',bank:800}];
 const draft=original.map((item,index)=>({...templateRows([item])[0],sourceIndex:index}));
 const inserted=insertTemplateRow(draft,1,2);inserted[1].name='ใหม่';
 assert.equal(inserted[1].level,2);
 const moved=moveTemplateRow(inserted,2,0);
 const result=applyReportTemplate(original,moved);
 assert.deepEqual(result.map(item=>item.name),['สอง','หนึ่ง','ใหม่']);
 assert.equal(result[0].bank,800);assert.equal(result[1].cash,100);assert.equal(result[2].bank,0);
 assert.deepEqual(original.map(item=>item.name),['หนึ่ง','สอง']);
 assert.equal(moveTemplateRow(draft,0,-1),draft);
});
