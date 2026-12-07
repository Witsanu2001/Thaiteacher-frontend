import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const code=ts.transpileModule(fs.readFileSync('src/modules/schoolFinance/const/inlineBudgetHistory.ts','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {isBudgetContentChange,latestAmountChange}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const row={name:'เงินรายได้สถานศึกษา',cash:0,bank:500,government:0,note:''};
test('reordering and structure-only edits do not mark a row or produce financial changes',()=>{
 for(const before of [{...row,name:'รายการก่อนย้าย',bank:900},{...row,level:2},{...row,group:true}]){
  const change={rowIndex:1,before,after:row};
  assert.equal(isBudgetContentChange(change),false);
  assert.equal(latestAmountChange(row,'bank',[{id:'move',changes:[change]}]),undefined);
 }
});
test('real amount and note changes remain visible',()=>{
 const change={rowIndex:1,before:{...row,bank:2500},after:row};
 assert.equal(isBudgetContentChange(change),true);
 assert.equal(latestAmountChange(row,'bank',[{id:'edit',activity:{kind:'balance'},changes:[change]}]).delta,-2000);
 assert.equal(isBudgetContentChange({...change,before:{...row,note:'ก่อนแก้'}}),true);
});

test('daily expenses include cashbook, loan and legacy project history with no before snapshot',()=>{
 const name='ค่ากิจกรรมพัฒนาผู้เรียน';
 const values=bank=>({...row,name,bank});
 const event=(kind,before,after)=>({id:kind,activity:{kind},changes:[{rowIndex:0,before:before===null?null:values(before),after:values(after)}]});
 const events=[event('project_expense',null,30245.57),event('loan_approval',31745.57,30745.57),event('cashbook',32745.57,31745.57),event('balance',0,32745.57)];
 assert.equal(latestAmountChange(values(30245.57),'bank',events).delta,-2500);
 assert.equal(latestAmountChange(values(32745.57),'bank',events),undefined);
});
