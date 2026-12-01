import {test,after} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
import JSZip from "jszip";
const compile=(source)=>ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const dataUrl=(js)=>"data:text/javascript;base64,"+Buffer.from(js).toString("base64");
const source=(name)=>fs.readFileSync(new URL(`../src/modules/gimini-ai/const/${name}.ts`,import.meta.url),"utf8");
const modelUrl=dataUrl(compile(source("aiDocument")));
const {validateAiDocument,aiDocumentName}=await import(modelUrl);
const {buildAiDocument}=await import(dataUrl(compile(source("buildAiDocument")).replace('"docx"',JSON.stringify(import.meta.resolve("docx"))).replace(/"(?:\.\/|\.\.\/const\/)aiDocument"/g,JSON.stringify(modelUrl))));
const apiJs=compile(source("generateAiDocument")).replace(/"(?:\.\/|\.\.\/const\/)aiDocument"/g,JSON.stringify(modelUrl)).replace(/"(?:\.\/|\.\.\/const\/)prepareAiAttachment"/g,JSON.stringify(dataUrl('export const prepareAiAttachment=async()=>{throw new Error("unexpected attachment")}')));
const {generateAiDocument}=await import(dataUrl(apiJs));
const fixture={title:"บันทึกข้อความขออนุมัติซื้อวัสดุ",blocks:[{kind:"paragraph",text:"เรียน [ระบุผู้รับ]\nขออนุมัติจัดซื้อกระดาษ จำนวน 850.00 บาท",rows:[]},{kind:"heading",text:"รายการวัสดุ",rows:[]},{kind:"table",text:"",rows:[["รายการ","จำนวนเงิน"],["กระดาษ A4","850.00"]]},{kind:"signature",text:"ลงชื่อ [ระบุผู้ทำ]\nตำแหน่ง [ระบุตำแหน่ง]",rows:[]}]};
test("creates genuine A4 Word with Thai font, title, table and explicit line breaks",async()=>{
 const bytes=await buildAiDocument(fixture);assert.equal(bytes[0],0x50);assert.equal(bytes[1],0x4b);
 const zip=await JSZip.loadAsync(bytes);const xml=await zip.file("word/document.xml").async("string");const styles=await zip.file("word/styles.xml").async("string");
 assert.match(xml,/ขออนุมัติจัดซื้อกระดาษ/);assert.match(xml,/850\.00/);assert.match(xml,/<w:tbl>/);assert.match(xml,/<w:br\/>/);
 assert.match(xml,/w:w="11906"/);assert.match(xml,/w:h="16838"/);assert.match(styles,/TH Sarabun PSK/);assert.match(xml,/w:val="Title"/);
});
test("rejects incomplete documents, executable block types and uneven tables",()=>{
 assert.throws(()=>validateAiDocument({reply:"ร่างเสร็จแล้ว"}));
 assert.throws(()=>validateAiDocument({...fixture,blocks:[{kind:"html",text:"<script>bad</script>",rows:[]}]}));
 assert.throws(()=>validateAiDocument({...fixture,blocks:[{kind:"table",text:"",rows:[["A","B"],["C"]]}]}));
 assert.throws(()=>validateAiDocument({...fixture,blocks:Array(81).fill(fixture.blocks[0])}));
 assert.equal(aiDocumentName('ชื่อ/เอกสาร\n'),"ชื่อ_เอกสาร_.docx");
});
const originalFetch=globalThis.fetch;after(()=>{globalThis.fetch=originalFetch;});
const request={endpoint:"https://example.test/api/ai/chat",getAccessToken:async()=>"test-token",viewAsUid:"target",prompt:"ขออนุมัติซื้อกระดาษ 850 บาท",kind:"บันทึกข้อความ",signal:new AbortController().signal};
test("requests structured drafting through authenticated Gemini endpoint without unrelated chat history",async()=>{
 let sent;
 globalThis.fetch=async(url,options)=>{sent={url,options};return {ok:true,json:async()=>({document:fixture})};};
 const draft=await generateAiDocument(request);assert.deepEqual(draft,fixture);
 const body=JSON.parse(sent.options.body);assert.equal(body.mode,"document");assert.equal(body.viewAsUid,"target");assert.deepEqual(body.history,[]);assert.equal(sent.options.headers.Authorization,"Bearer test-token");
});
test("fails clearly for old backend, exhausted quota and missing login",async()=>{
 globalThis.fetch=async()=>({ok:true,json:async()=>({reply:"คำตอบแชทเก่า"})});
 await assert.rejects(generateAiDocument(request),/อัปเดต ai-service/);
 globalThis.fetch=async()=>({ok:false,status:429,json:async()=>({})});
 await assert.rejects(generateAiDocument(request),/โควตา/);
 await assert.rejects(generateAiDocument({...request,getAccessToken:undefined}),/เข้าสู่ระบบ/);
});
