import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium,expect} from '@playwright/test';
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();
const browser=await chromium.launch({channel:'chromium',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1280,height:800}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let reports=Array.from({length:12},(_,i)=>({date:`2026-10-${String(i+1).padStart(2,'0')}`,version:`v${i+1}`,rows:[{name:'เงินรายได้',cash:500,bank:1000,government:0,note:''}]}));
 const deleted=[];let deletes=0,puts=0;
 await page.route('**/api/v1/**',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.pathname.endsWith('/budget-reports')){
   if(request.method()==='DELETE'){
    deletes++;const date=url.searchParams.get('date');
    assert.equal(request.headers()['x-data-version'],'0');
    assert.equal(request.headers()['if-match'],reports.find(report=>report.date===date).version);
    if(date==='2026-10-11')return route.fulfill({status:409,json:{error:'report_date_in_use'}});
    reports=reports.filter(report=>report.date!==date);deleted.push(date);
    return route.fulfill({json:{deletedDate:date}});
   }
   if(request.method()==='PUT'){puts++;return route.fulfill({json:{versions:{}}});}
   return route.fulfill({headers:{'x-deleted-report-dates':JSON.stringify(deleted),'access-control-expose-headers':'X-Deleted-Report-Dates'},json:reports});
  }
  return route.fulfill({json:{mode:'manual'}});
 });
 const url=server.resolvedUrls.local[0]+'scripts/fixtures/report-dates.html';
 await page.goto(url);
 await expect(page.getByRole('button',{name:'ลบวันที่',exact:false})).toHaveCount(10);
 await page.getByRole('button',{name:'ถัดไป',exact:true}).click();
 await expect(page.getByRole('button',{name:'ลบวันที่',exact:false})).toHaveCount(2);
 await page.getByRole('button',{name:'ก่อนหน้า',exact:true}).click();
 await page.getByRole('button',{name:'ลบวันที่',exact:false}).first().click();
 await page.getByRole('dialog').getByRole('button',{name:'ยกเลิก',exact:true}).click();assert.equal(deletes,0);
 await page.getByRole('button',{name:'ลบวันที่',exact:false}).first().click();
 await page.getByRole('button',{name:'ยืนยันลบวันที่',exact:true}).click();
 await expect(page.getByRole('dialog')).toHaveCount(0);assert.equal(deletes,1);assert.equal(reports.length,11);
 await page.getByRole('button',{name:'ลบวันที่',exact:false}).first().click();
 await page.getByRole('button',{name:'ยืนยันลบวันที่',exact:true}).click();
 await expect(page.getByRole('alert')).toContainText('มีรายรับ–รายจ่าย');
 assert.equal(reports.length,11);
 await page.getByRole('dialog').getByRole('button',{name:'ยกเลิก',exact:true}).click();
 // A stale browser cache must never recreate a date deleted on another session.
 await page.evaluate(()=>{
  const key=Object.keys(localStorage).find(key=>key.endsWith(':school-finances-v2'));
  const schools=JSON.parse(localStorage.getItem(key));
  schools[0].reports.push({date:'2026-10-12',rows:[{name:'old cache',cash:500,bank:1000,government:0}]});
  localStorage.setItem(key,JSON.stringify(schools));
 });
 await page.reload();await expect(page.getByText(/11 วัน/)).toBeVisible();assert.equal(puts,0);
 await page.setViewportSize({width:390,height:600});
 await page.getByRole('button',{name:'ลบวันที่',exact:false}).first().click();
 const box=await page.getByRole('dialog').boundingBox();assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=390&&box.y+box.height<=600);
 assert.deepEqual(errors,[]);
 console.log('PASS report dates: 10-per-page, cancel, versioned deletion, linked-data error, stale-cache suppression and mobile dialog');
}finally{await browser.close();await server.close();}
