import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import ts from 'typescript';
const source=ts.transpileModule(fs.readFileSync('src/modules/projects/const/projectModel.ts','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {projectNameError}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
test('the reported Thai project name is accepted',()=>{const name='โครงการขับเคลื่อนความสามารถในการอ่านเขียนภาษาไทย  ระดับชั้น ป.1-6 เพื่อให้นักเรียนปลอดการอ่านไม่ออกเขียนไม่ได้';assert.equal(Buffer.byteLength(name),314);assert.equal(projectNameError(name),'');});
test('frontend name boundaries match backend Unicode character counting',()=>{for(const char of ['ก','a','📚']){assert.equal(projectNameError(char.repeat(300)),'');assert.match(projectNameError(char.repeat(301)),/300/);}assert.match(projectNameError('   '),/กรอก/);});
