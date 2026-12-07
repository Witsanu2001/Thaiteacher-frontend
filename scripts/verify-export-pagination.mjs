import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();
const browser=await chromium.launch({channel:'chromium',headless:true});
try{
const page=await browser.newPage();
let records=Array.from({length:25},(_,i)=>({id:'test-'+i,school:'โรงเรียนทดสอบ',date:'2026-12-01',createdAt:'2026-12-01T00:00:00Z',format:'Word'}));
const lists=[],details=[];
await page.route('**/api/v1/schools/finance/export-history?**',async route=>{
 const request=route.request(),url=new URL(request.url()),id=url.searchParams.get('id');
 assert.match(request.headers().authorization,/Bearer fixture-token/);
 if(request.method()==='DELETE'){records=records.filter(x=>x.id!==id);return route.fulfill({json:{ok:true}});}
 if(request.method()==='POST')return route.fulfill({json:{ok:true}});
 if(id){details.push(id);return route.fulfill({status:404,json:{error:'export_not_found'}});}
 assert.equal(url.searchParams.get('limit'),'10');
 const cursor=url.searchParams.get('cursor')||'';lists.push(cursor);
 const start=cursor?Number(cursor):0,items=records.slice(start,start+10),hasMore=start+10<records.length;
 await route.fulfill({json:{items,hasMore,nextCursor:hasMore?String(start+10):undefined}});
});
await page.goto(server.resolvedUrls.local[0]+'scripts/fixtures/cashbook-documents.html?archive');
await page.waitForFunction(()=>document.querySelectorAll('article').length===10);
assert.deepEqual(lists,['']);
const nav=page.getByRole('navigation',{name:'แบ่งหน้าประวัติการส่งออก'});
await nav.getByRole('button',{name:'ถัดไป',exact:true}).click();
await page.waitForFunction(()=>document.querySelector('article h4')?.textContent.includes('รายงานเงิน'));
await page.waitForFunction(()=>document.querySelector('nav')?.textContent.includes('หน้า 2'));
assert.deepEqual(lists,['','10']);
await nav.getByRole('button',{name:'ก่อนหน้า',exact:true}).click();
await page.waitForFunction(()=>document.querySelector('nav')?.textContent.includes('หน้า 1'));
assert.deepEqual(lists,['','10']);
await nav.getByRole('button',{name:'ถัดไป',exact:true}).click();
await nav.getByRole('button',{name:'ถัดไป',exact:true}).click();
await page.waitForFunction(()=>document.querySelectorAll('article').length===5);
assert.deepEqual(lists,['','10','20']);assert.equal(await nav.getByRole('button',{name:'ถัดไป',exact:true}).isDisabled(),true);
await page.getByRole('button',{name:'เปิดตัวอย่าง',exact:true}).first().click();
await page.waitForFunction(()=>!document.querySelector('article button')?.disabled);
assert.deepEqual(details,['test-20']);
page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'ลบประวัติ',exact:true}).first().click();
await page.waitForFunction(()=>document.querySelector('nav')?.textContent.includes('หน้า 1'));
assert.deepEqual(lists,['','10','20','']);
console.log('PASS API pages fetch ten summaries on demand, reuse previous pages, fetch one detail on open, reset after delete');
}finally{await browser.close();await server.close();}
