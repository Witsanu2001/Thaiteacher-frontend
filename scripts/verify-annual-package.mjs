import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium,expect} from '@playwright/test';
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();
const browser=await chromium.launch({channel:'chromium',headless:true});
try{
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/v1/payments**',route=>{
  const url=new URL(route.request().url());
  if(url.pathname.endsWith('/quote'))return route.fulfill({json:{amountSatang:9900,monthlyPriceSatang:9900,billingMode:'school',annualAIPriceSatang:99900}});
  if(url.pathname.endsWith('/admin'))return route.fulfill({json:[{uid:'fixture',id:'annual',packageId:'annual_ai',durationMonths:12,status:'pending',amount:999,slipPath:'payment-slips/fixture/annual.png',submittedAt:'2026-12-07T00:00:00Z',displayName:'ครูทดสอบ',email:'fixture@example.test',schoolName:'โรงเรียนทดสอบ'}]});
  if(url.pathname.endsWith('/slip'))return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64')});
  return route.fulfill({json:[]});
 });
 const url=server.resolvedUrls.local[0]+'scripts/fixtures/annual-package.html';
 await page.goto(url);
 const annual=page.getByRole('button',{name:/รายปี \+ AI/});
 await expect(annual).toBeEnabled();await annual.click();await expect(annual).toHaveAttribute('aria-pressed','true');
 await expect(page.getByText('ยอดชำระสำหรับ 1 ปี (12 เดือน)',{exact:true})).toBeVisible();
 await expect(page.getByText('999.00 บาท',{exact:true})).toBeVisible();
 await expect(page.getByText(/ใช้ AI ช่วยตอบคำถาม/)).toBeVisible();
 await page.getByRole('button',{name:/รายเดือน/}).click();
 await expect(page.getByText('ยอดชำระสำหรับ 1 เดือน',{exact:true})).toBeVisible();
 await expect(page.getByText('99.00 บาท',{exact:true})).toBeVisible();
 const attempt=await page.evaluate(async()=>{
  const {newPaymentAttempt}=await import('/src/modules/payments/const/paymentSubmission.ts');
  const result=newPaymentAttempt('fixture',{file:new File(['test'],'slip.png'),extension:'png',contentType:'image/png'},999,'annual_ai');
  return {amount:result.amount,packageId:result.packageId};
 });assert.deepEqual(attempt,{amount:999,packageId:'annual_ai'});
 await page.goto(url+'?admin');
 await expect(page.getByText('รายปี + AI · 12 เดือน',{exact:true})).toBeVisible();
 const open=page.getByRole('button',{name:/ตรวจสลิป|ตรวจสอบ|ดูสลิป/}).first();await open.click();
 await expect(page.getByRole('button',{name:'อนุมัติ 12 เดือน + AI',exact:true})).toBeEnabled();
 assert.deepEqual(errors,[]);
 console.log('PASS annual package: 999/year with AI, monthly unchanged, frozen payment attempt and admin 12-month approval');
}finally{await browser.close();await server.close();}
