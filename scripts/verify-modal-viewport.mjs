import assert from "node:assert/strict";
import {createServer} from "vite";
import {chromium} from "@playwright/test";
const server=await createServer({server:{host:"127.0.0.1",port:0,strictPort:true}});await server.listen();let browser;
try{
 browser=await chromium.launch({channel:"chromium",headless:true});
 const page=await browser.newPage({reducedMotion:"reduce"});page.setDefaultTimeout(15000);const errors=[];page.on("pageerror",e=>errors.push(e.message));
 const base=server.resolvedUrls.local[0];
 async function fits(locator){const box=await locator.boundingBox();assert.ok(box&&box.x>=-1&&box.y>=-1&&box.x+box.width<=page.viewportSize().width+1&&box.y+box.height<=page.viewportSize().height+1,JSON.stringify(box));}
 for(const viewport of [{width:1280,height:600},{width:768,height:600},{width:390,height:500},{width:844,height:320}]){
  await page.setViewportSize(viewport);
  await page.goto(`${base}scripts/fixtures/income-expense.html?clipped`);
  await page.getByRole("button",{name:"บันทึกรายรับ",exact:true}).click();
  const modal=page.getByRole("dialog",{name:"",exact:true});await fits(modal);
  assert.equal(await page.locator("#root [aria-modal=true]").count(),0,"modal must escape transformed page");
  assert.equal(await modal.getByLabel("รับจาก",{exact:true}).count(),1);
  const save=modal.getByRole("button",{name:"บันทึกรายการ",exact:true});await save.scrollIntoViewIfNeeded();await fits(save);
  await modal.getByLabel("ประเภท",{exact:true}).selectOption("expense");
  assert.equal(await modal.getByLabel("จ่ายให้",{exact:true}).count(),1);
  const dateButton=modal.getByRole("button",{name:/^เลือกวันที่/});await dateButton.scrollIntoViewIfNeeded();await dateButton.click();
  const calendar=page.getByRole("dialog",{name:"เลือกวันที่ในปฏิทิน",exact:true});await fits(calendar);
  await calendar.getByRole("button",{name:"เดือนถัดไป",exact:true}).click();await fits(calendar);
  await calendar.getByRole("button",{name:/^15\//}).scrollIntoViewIfNeeded();await calendar.getByRole("button",{name:/^15\//}).click();assert.equal(await calendar.count(),0);
  await modal.getByRole("button",{name:"ปิด",exact:true}).click();
  await page.goto(`${base}scripts/fixtures/modal-viewport.html`);
  await page.getByRole("button",{name:"เปิดโครงการ",exact:true}).click();const project=page.getByRole("dialog",{name:"แก้ไขโครงการ",exact:true});await fits(project);
  const projectSave=project.getByRole("button",{name:"เพิ่มในตัวอย่าง",exact:true});await projectSave.scrollIntoViewIfNeeded();await fits(projectSave);
  await page.goto(`${base}scripts/fixtures/modal-viewport.html`);await page.getByRole("button",{name:"เปิด native dialog",exact:true}).click();const native=page.locator("dialog[open]");await fits(native);
  const nativePicker=native.getByRole("button",{name:/^เลือกวันที่/});await nativePicker.scrollIntoViewIfNeeded();await nativePicker.click();const nativeCalendar=page.getByRole("dialog",{name:"เลือกวันที่ในปฏิทิน",exact:true});await fits(nativeCalendar);
  assert.equal(await native.locator('[aria-label="เลือกวันที่ในปฏิทิน"]').count(),1,"calendar must stay in native top layer");
  await nativeCalendar.getByRole("button",{name:/^15\//}).click();
  assert.match(await nativePicker.innerText(),/15\//);
  await nativePicker.click();
  await nativeCalendar.press("Escape");await native.getByRole("button",{name:"ปิด native dialog",exact:true}).scrollIntoViewIfNeeded();await fits(native.getByRole("button",{name:"ปิด native dialog",exact:true}));
 }
 await page.setViewportSize({width:390,height:844});
 await page.goto(`${base}scripts/fixtures/income-expense.html?clipped`);
 await page.getByRole("button",{name:"บันทึกรายรับ",exact:true}).click();
 await page.evaluate(()=>{
  for(const [key,value] of Object.entries({height:320,offsetTop:120}))Object.defineProperty(window.visualViewport,key,{configurable:true,value});
  window.visualViewport.dispatchEvent(new Event("resize"));
 });
 const keyboardModal=page.locator('[aria-modal="true"]');
 await page.waitForFunction(()=>document.querySelector('[aria-modal="true"]').getBoundingClientRect().height<=296);
 const keyboardSave=keyboardModal.getByRole("button",{name:"บันทึกรายการ",exact:true});await keyboardSave.scrollIntoViewIfNeeded();
 const keyBox=await keyboardSave.boundingBox();assert.ok(keyBox.y>=120&&keyBox.y+keyBox.height<=440,"save must remain above the simulated keyboard");
 assert.deepEqual(errors,[]);console.log("PASS modal bounds and footer reachability, transformed parents, dynamic party labels, calendar flip/clamp, native top layer at 4 viewport sizes and simulated keyboard viewport");
}finally{await browser?.close();await server.close();}
