import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium,expect} from '@playwright/test';
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();
const browser=await chromium.launch({channel:'chromium',headless:true});
try{
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const viewport of [{width:1920,height:920},{width:1536,height:735},{width:1280,height:720},{width:390,height:600},{width:844,height:390}]){
  await page.setViewportSize(viewport);await page.goto(server.resolvedUrls.local[0]+'scripts/fixtures/modal-coach.html');
  await page.getByRole('button',{name:'บันทึกรายจ่าย',exact:true}).waitFor();
  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('thaiteacher:start-tour',{detail:{path:'/finance/income-expense',step:3}})));
  await expect(page.locator('#tour-title')).toHaveText('บันทึกรายจ่าย');
  const modal=page.locator('[data-tour="tour-active-modal"]');await modal.waitFor();
  const coach=page.getByRole('dialog',{name:'บันทึกรายจ่าย',exact:true});
  await expect.poll(async()=>{const box=await coach.boundingBox();return box&&box.x>=0&&box.y>=0&&box.x+box.width<=viewport.width+1&&box.y+box.height<=viewport.height+1;}).toBe(true);
  if(viewport.width>=1280){
   await expect.poll(async()=>{const a=await modal.boundingBox(),b=await coach.boundingBox();return b.x+b.width<=a.x-10||b.x>=a.x+a.width+10;}).toBe(true);
   const description=page.locator('#tour-description');await expect(description).toContainText('เลือกประเภทเงินให้ถูกต้อง');
   const visible=await description.evaluate(el=>{const text=el.getBoundingClientRect(),body=el.parentElement.getBoundingClientRect();return text.top>=body.top&&text.bottom<=body.bottom+1;});
   assert.ok(visible,'desktop explanation must be fully readable without scrolling');
  }
  const next=coach.getByRole('button',{name:'ถัดไป',exact:true});await next.scrollIntoViewIfNeeded();await expect(next).toBeVisible();
 }
 assert.deepEqual(errors,[]);console.log('PASS modal coach: beside real expense modal at desktop and scaled widths, full explanation visible, small-screen bounds and reachable controls');
}finally{await browser.close();await server.close();}
