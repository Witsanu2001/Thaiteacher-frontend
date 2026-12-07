import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium,expect} from '@playwright/test';
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();
const browser=await chromium.launch({channel:'chromium',headless:true});
try{
 const page=await browser.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));
 const future=new Date(Date.now()+86400000*30).toISOString(),past=new Date(Date.now()-86400000).toISOString();
 let profiles=[{uid:'paid',email:'paid@example.test',displayName:'ครูชำระเงิน',schoolName:'โรงเรียนทดสอบ',position:'ครู',role:'user',plan:'paid',status:'active',paidUntil:future,createdAt:past},{uid:'expired',email:'expired@example.test',displayName:'ครูหมดอายุ',schoolName:'โรงเรียนทดสอบ',position:'ครู',role:'user',plan:'paid',status:'active',paidUntil:past,createdAt:past},{uid:'trial',email:'trial@example.test',displayName:'ครูทดลอง',schoolName:'โรงเรียนทดสอบ',position:'ครู',role:'user',plan:'trial',status:'active',paidUntil:null,createdAt:past}];
 const changes=[];
 await page.route('**/api/v1/**',route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.pathname.endsWith('/ai-access')){
   const data=request.postDataJSON();changes.push(data);assert.equal(request.method(),'PATCH');assert.equal(request.headers().authorization,'Bearer fixture-token');
   const target=profiles[0];const updated={...target,aiPaidUntil:data.enabled?future:null};profiles[0]=updated;
   return route.fulfill({json:updated});
  }
  if(url.pathname.endsWith('/users/admin'))return route.fulfill({json:profiles});
  return route.fulfill({json:[]});
 });
 await page.goto(server.resolvedUrls.local[0]+'scripts/fixtures/admin-ai-access.html');
 await page.getByRole('tab',{name:'สิทธิ์ AI',exact:true}).click();
 const toggle=page.getByRole('switch',{name:'สิทธิ์ AI paid@example.test',exact:true});
 await expect(toggle).toHaveAttribute('aria-checked','false');await toggle.click();
 await expect(toggle).toHaveAttribute('aria-checked','true');await expect(page.getByText(/ใช้ AI ได้ถึง/)).toBeVisible();
 assert.equal(profiles[0].paidUntil,future);assert.equal(profiles[0].plan,'paid');
 await toggle.click();await expect(toggle).toHaveAttribute('aria-checked','false');
 await expect(page.getByRole('switch',{name:'สิทธิ์ AI expired@example.test',exact:true})).toBeDisabled();
 await expect(page.getByRole('switch',{name:'สิทธิ์ AI trial@example.test',exact:true})).toHaveCount(0);
 assert.deepEqual(changes,[{enabled:true},{enabled:false}]);
 await page.getByPlaceholder('ค้นหาชื่อ อีเมล หรือโรงเรียน').fill('expired@example.test');
 await expect(toggle).toHaveCount(0);await expect(page.getByRole('switch')).toHaveCount(1);
 assert.deepEqual(errors,[]);
 console.log('PASS admin AI tab: paid users only, grant/revoke, expiry, original subscription preserved and search');
}finally{await browser.close();await server.close();}
