import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import ts from 'typescript';
const code=ts.transpileModule(fs.readFileSync('src/shared/const/tourContent.ts','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {pageTours}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
test('AI help catalogue follows the exact visible guide steps',()=>{
 const expected=Object.fromEntries(Object.entries(pageTours).map(([path,topic])=>[path,{name:topic.name,steps:topic.steps.map(({title,description,target})=>({title,description,target:target||''}))}]));
 const actual=JSON.parse(fs.readFileSync('../Thaiteacher-backend/services/ai-service/help_topics.json','utf8'));
 assert.deepEqual(actual,expected);
});
