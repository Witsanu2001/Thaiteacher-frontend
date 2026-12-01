import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
const source=readFileSync(new URL("../src/shared/funtion/supportRetention.ts",import.meta.url),"utf8");
const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {retainedSupportMessages}=await import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));
test("support history uses a rolling 72-hour boundary and preserves retained messages",()=>{
 const now=Date.parse("2026-12-01T12:00:00Z");const cutoff=now-72*3600*1000;
 const input=[{id:"recent",createdAt:new Date(cutoff+1).toISOString()},{id:"boundary",createdAt:new Date(cutoff).toISOString()},{id:"old",createdAt:new Date(cutoff-1).toISOString()},{id:"invalid",createdAt:"invalid"}];
 const kept=retainedSupportMessages(input,now);assert.deepEqual(kept.map(item=>item.id),["recent"]);assert.equal(kept[0],input[0]);assert.equal(input.length,4);
});
