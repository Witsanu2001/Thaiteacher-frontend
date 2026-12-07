import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
import { Document, Packer, Paragraph, TextRun } from "docx";
import { openHeadlessDocument, writeOoxmlPackage, serializeOoxmlPart } from "@docx-editor.dev/core/store";
const source = fs.readFileSync(new URL("../src/modules/report-form/const/docxDraft.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
  .replaceAll('"@docx-editor.dev/core/store"', JSON.stringify(import.meta.resolve("@docx-editor.dev/core/store")));
const helpers = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
const bytes = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph({ children: [new TextRun({ text: "รายงานภาษาไทย", bold: true, italics: true, underline: {} })] })] }] }));

test("opens genuine DOCX and preserves Thai text and formatting through the editor package writer", async () => {
  const input = await helpers.readDocxFile(new File([bytes], "ต้นฉบับ.docx"));
  const opened = openHeadlessDocument(new Uint8Array(input));
  assert.equal(opened.ok, true);
  const before = serializeOoxmlPart(opened.view.part());
  const exported = writeOoxmlPackage(opened.view.currentPackage());
  const reopened = openHeadlessDocument(exported);
  assert.equal(reopened.ok, true);
  assert.deepEqual(serializeOoxmlPart(reopened.view.part()), before);
  assert.match(String(before), /รายงานภาษาไทย/);
});
test("rejects wrong extensions, empty files and a ZIP renamed to DOCX before replacing the document", async () => {
  await assert.rejects(helpers.readDocxFile(new File([bytes], "report.docm")));
  await assert.rejects(helpers.readDocxFile(new File([], "empty.docx")));
  await assert.rejects(helpers.readDocxFile(new File(["hello"], "fake.docx")));
  await assert.rejects(helpers.readDocxFile(new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04])], "bad.docx")));
});
test("rejects oversized files and sanitizes exported filenames", async () => {
  await assert.rejects(helpers.readDocxFile({ name: "big.docx", size: helpers.MAX_DOCX_SIZE + 1 }));
  assert.equal(helpers.docxFileName("report"), "report.docx");
  assert.equal(helpers.docxFileName("a/b\n.docx"), "a_b_.docx");
  assert.equal(helpers.docxFileName(""), "เอกสารใหม่.docx");
});

const serviceSource = fs.readFileSync(new URL("../src/config/services/word-document.service.ts", import.meta.url), "utf8");
const serviceJs = ts.transpileModule(serviceSource, {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText
 .replace(/import axios from "axios";/, "const axios = globalThis.__wordTestAxios;")
 .replace(/import \{ activeDataVersion \} from [^;]+;/, "const activeDataVersion = () => 7;")
 .replace(/import \{ MAX_DOCX_SIZE, readDocxFile \} from [^;]+;/, "const {MAX_DOCX_SIZE,readDocxFile} = globalThis.__wordTestHelpers;")
 .replaceAll('import.meta.env.VITE_API_URL', '""');
let stored, version = "", rejectWrite = false;
globalThis.__wordTestHelpers = helpers;
globalThis.__wordTestAxios = {
 async get(){return {data:{values:stored ? {[stored.key]:stored.value}:{},versions:stored ? {[stored.key]:version}:{}}};},
 async put(url, body, options){
  assert.equal(options.headers.Authorization,"Bearer test-token");
  assert.equal(options.headers["X-Data-Version"],"7");
  if(rejectWrite || (stored ? body.expectedVersion !== version : body.expectedVersion !== undefined)) throw new Error("stale_app_state");
  stored = body; version = "v" + (Number(version.slice(1)||0)+1); return {data:{version}};
 }
};
const cloud = await import("data:text/javascript;base64," + Buffer.from(serviceJs).toString("base64"));
const testUser = {getIdToken:async()=>"test-token"};
test("cloud roundtrip retains exact DOCX bytes, filename, formatting and version",async()=>{
 const draft={name:"รายงาน.docx",bytes:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),savedAt:123};
 assert.equal(await cloud.readWordDocument(testUser,"โรงเรียน"),undefined);
 const next=await cloud.writeWordDocument(testUser,"โรงเรียน",draft,"");
 const restored=await cloud.readWordDocument(testUser,"โรงเรียน");
 assert.equal(restored.version,next); assert.equal(restored.name,draft.name);
 assert.deepEqual(new Uint8Array(restored.bytes),new Uint8Array(draft.bytes));
 rejectWrite=true;
 await assert.rejects(cloud.writeWordDocument(testUser,"โรงเรียน",draft,next),/stale_app_state/);
 assert.equal((await cloud.readWordDocument(testUser,"โรงเรียน")).version,next);
});

const errorSource=fs.readFileSync(new URL("../src/modules/report-form/const/wordSaveError.ts",import.meta.url),"utf8");
const errorJs=ts.transpileModule(errorSource,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText.replace('"axios"',JSON.stringify(import.meta.resolve("axios")));
const {wordSaveError}=await import("data:text/javascript;base64,"+Buffer.from(errorJs).toString("base64"));
test("reports local storage failure without implying an API request or successful backup",()=>{
 const message=wordSaveError(new DOMException("full","QuotaExceededError"),"local",false);
 assert.match(message,/พื้นที่เก็บร่างในเครื่องเต็ม/);
 assert.match(message,/ยังไม่ได้ส่ง API/);
 assert.doesNotMatch(message,/ร่างในเครื่องบันทึกแล้ว/);
});
test("distinguishes version conflicts, HTTP failures and offline saves with an existing local backup",()=>{
 assert.match(wordSaveError(new Error("word_version_conflict"),"load",true),/ยังไม่ส่งคำสั่งบันทึกทับ/);
 const denied={isAxiosError:true,response:{status:403,data:{error:"subscription_expired"}}};
 assert.match(wordSaveError(denied,"cloud",true),/ไม่อนุญาต/);
 assert.match(wordSaveError(denied,"cloud",true),/ร่างในเครื่องบันทึกแล้ว/);
 assert.match(wordSaveError({isAxiosError:true},"cloud",true),/เชื่อมต่อระบบไม่ได้/);
 assert.match(wordSaveError({isAxiosError:true,response:{status:502}},"cloud",true),/HTTP 502/);
});

const latestSource=fs.readFileSync(new URL("../src/modules/report-form/const/latestWordDraft.ts",import.meta.url),"utf8");
const latestJs=ts.transpileModule(latestSource,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {latestWordDraft}=await import("data:text/javascript;base64,"+Buffer.from(latestJs).toString("base64"));
test("overview preview chooses the newest saved DOCX without rebuilding its formatted bytes",()=>{
 const local={name:"จัดตำแหน่งแล้ว.docx",bytes:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),savedAt:200,pendingCloud:true};
 const remote={...local,name:"ฉบับเก่า.docx",savedAt:100};
 assert.equal(latestWordDraft(local,remote).draft,local);
 assert.equal(latestWordDraft(local,remote).draft.bytes,local.bytes);
 assert.equal(latestWordDraft(local,remote).source,"local");
 assert.equal(latestWordDraft(local,{...remote,savedAt:300}).source,"remote");
 assert.equal(latestWordDraft(undefined,remote).draft,remote);
 assert.equal(latestWordDraft(local,undefined).draft,local);
 assert.equal(latestWordDraft(),undefined);
 assert.equal(latestWordDraft(local,{...remote,savedAt:200}).source,"remote");
});
