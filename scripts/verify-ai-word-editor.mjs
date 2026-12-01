import assert from "node:assert/strict";
import {readFile,mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {createServer} from "vite";
import {chromium} from "@playwright/test";
import JSZip from "jszip";

const server=await createServer({server:{host:"127.0.0.1",port:0,strictPort:true}});
await server.listen();
const browser=await chromium.launch({channel:"chromium",headless:true}).catch(async error=>{await server.close();throw error;});
const context=await browser.newContext({viewport:{width:1440,height:1080},acceptDownloads:true});
const page=await context.newPage();const errors=[],unexpectedDialogs=[];let aiCalls=0;
page.on("pageerror",error=>errors.push(error.message));
page.on("dialog",async dialog=>{if(dialog.message().includes("การร่างใหม่"))await dialog.accept();else{unexpectedDialogs.push(dialog.message());await dialog.dismiss();}});
await page.route("**/fixture-ai",route=>{aiCalls++;return route.fulfill({json:{document:{title:"เอกสารฉบับใหม่",blocks:[{kind:"paragraph",text:"NEW-GENERATION-CHECK",rows:[]}]}}});});
const url=`${server.resolvedUrls.local[0]}scripts/fixtures/ai-word-editor.html`;
const output=resolve("tmp/ai-word-check");await mkdir(output,{recursive:true});
const ready=async()=>{await page.getByRole("button",{name:"Preview / PDF / Word",exact:true}).waitFor();await page.waitForFunction(()=>[...document.querySelectorAll("button")].some(button=>button.textContent.includes("Preview / PDF / Word")&&!button.disabled),undefined,{timeout:30000});};
const exportWord=async()=>{
 await page.getByRole("button",{name:"Preview / PDF / Word",exact:true}).click();
 const download=page.waitForEvent("download");await page.getByRole("button",{name:"Word",exact:true}).click();
 const file=await download;const zip=await JSZip.loadAsync(await readFile(await file.path()));const xml=await zip.file("word/document.xml").async("string");
 await page.getByRole("button",{name:"ปิดตัวอย่าง Word",exact:true}).click();return xml;
};
try{
 await page.goto(url);await ready();
 assert.equal(await page.getByRole("textbox",{name:"ชื่อเอกสาร",exact:true}).count(),0,"old document form is still shown");
 await page.screenshot({path:resolve(output,"editor-desktop.png")});
 const input=page.locator('[contenteditable="true"]').first();await input.focus();await input.press("Control+End");await input.press("End");await input.press("Enter");await input.pressSequentially("EDITED-DOCX-CHECK");
 const edited=await exportWord();assert.match(edited,/EDITED-DOCX-CHECK/);assert.match(edited,/<w:tbl>/);assert.equal(aiCalls,0,"manual editing unexpectedly called Gemini");
 await page.getByRole("button",{name:"ปิดหน้าร่างเอกสาร",exact:true}).click();await page.getByRole("button",{name:"เปิดร่าง Word",exact:true}).click();await ready();
 assert.match(await exportWord(),/EDITED-DOCX-CHECK/,"reopening lost edited DOCX bytes");
 await page.setViewportSize({width:1024,height:768});await page.screenshot({path:resolve(output,"editor-tablet.png")});
 await page.getByText("แก้คำสั่ง / ให้ Gemini ร่างใหม่",{exact:true}).click();await page.getByLabel("ต้องการให้ช่วยร่างอะไร").fill("สร้างฉบับใหม่เพื่อทดสอบ");await page.getByRole("button",{name:"ให้ Gemini ร่างใหม่",exact:true}).click();await ready();
 const regenerated=await exportWord();assert.match(regenerated,/NEW-GENERATION-CHECK/);assert.doesNotMatch(regenerated,/EDITED-DOCX-CHECK/);assert.equal(aiCalls,1);
 await page.reload();await ready();assert.match(await exportWord(),/NEW-GENERATION-CHECK/,"reload did not restore the latest native draft");
 assert.deepEqual(errors,[]);assert.deepEqual(unexpectedDialogs,[]);
 console.log("AI Word editor: editable page, real table, latest DOCX export, local restore and new generation passed; Gemini called only once.");
 await page.goto(url+"?readonly=1");await ready();await page.getByRole("button",{name:"Preview / PDF / Word",exact:true}).click();assert.equal(await page.getByRole("button",{name:"Word",exact:true}).isDisabled(),true);assert.equal(await page.getByRole("button",{name:"PDF",exact:true}).isDisabled(),true);
 console.log("AI Word editor: expired/read-only accounts cannot export.");
}finally{await context.close();await browser.close();await server.close();}
