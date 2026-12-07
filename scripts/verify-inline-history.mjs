import {createServer} from 'vite';
import {chromium,expect} from '@playwright/test';
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();
const browser=await chromium.launch({channel:'chromium',headless:true});
try{
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const actor={uid:'fixture',name:'Google Name',email:'fixture@example.test'};
 const activity={at:new Date().toISOString(),actor,kind:'balance'};
 const before={name:'เงินรายหัว',cash:0,bank:35103.97,government:0,note:''};
 const after={...before,cash:2000,bank:33103.97,lastActivity:activity};
 const noted={...after,note:'แก้หมายเหตุภายหลัง'};
 const government={...before,name:'เงินอื่น',bank:0,government:500,lastActivity:activity};
 let historyCalls=0;
 const events=[{id:'note',activity,changes:[{rowIndex:0,before:after,after:noted},{rowIndex:1,before:{...before,name:'เงินรายได้สถานศึกษา'},after:{...noted,name:'เงินรายได้สถานศึกษา'}},{rowIndex:2,before:{...government,government:0},after:government}]},{id:'fixture',activity,changes:[{rowIndex:0,before,after}]}];
 await page.route('**/api/v1/**',route=>{
  const url=new URL(route.request().url());
  if(url.searchParams.has('historyDate')){
   historyCalls++;
   if(url.searchParams.get('row')==='all')return route.fulfill({json:{events}});
   const index=Number(url.searchParams.get('row'));
   if(index<0)return route.fulfill({status:400,json:{error:'invalid_history_query'}});
   return route.fulfill({json:{events:events.map(event=>({...event,changes:event.changes.filter(change=>change.rowIndex===index)})).filter(event=>event.changes.length)}});
  }
  if(url.pathname.endsWith('/budget-reports'))return route.fulfill({json:[{date,rows:[noted,{...noted,name:'เงินรายได้สถานศึกษา'},government],version:'fixture'}]});
  return route.fulfill({json:{mode:'manual'}});
 });
 await page.goto(server.resolvedUrls.local[0]+'scripts/fixtures/inline-history.html');
 const row=page.getByRole('row').filter({has:page.getByRole('rowheader',{name:/เงินรายหัว/})});
 await expect(row.getByText('▲ เพิ่ม 2,000.00',{exact:false}).first()).toBeVisible();
 await expect(row.getByText('▼ ลด 2,000.00',{exact:false}).first()).toBeVisible();
 await expect(page.getByText('แก้ไขแล้ว',{exact:true})).toHaveCount(0);
 await expect(page.getByText('จากการแก้ไขยอดล่าสุด',{exact:true})).toHaveCount(0);
 const other=page.getByRole('row').filter({has:page.getByRole('rowheader',{name:/เงินรายได้สถานศึกษา/})});
 await expect(other.getByText('▲ เพิ่ม 2,000.00 บาท',{exact:false})).toBeVisible();
 const govtRow=page.getByRole('row').filter({has:page.getByRole('rowheader',{name:'เงินอื่น',exact:false})});
 await expect(govtRow.getByText('▲ เพิ่ม 500.00 บาท',{exact:false})).toBeVisible();
 await expect(page.getByText('ครู ตัวอย่าง',{exact:true}).first()).toBeVisible();
 await expect(page.getByText('Google Name',{exact:true})).toHaveCount(0);
 expect(historyCalls).toBe(1);
 await page.evaluate(()=>window.fixtureRouter.navigate('/finance/income-expense'));
 await expect(page.getByText('หน้ารายรับรายจ่ายทดสอบ',{exact:true})).toBeVisible();
 const refreshed=page.waitForResponse(r=>r.url().includes('/budget-reports')&&!r.url().includes('historyDate'));
 await page.evaluate(()=>window.dispatchEvent(new Event('finance-report-changed')));await refreshed;
 expect(historyCalls).toBe(1);
 await page.evaluate(()=>window.fixtureRouter.navigate('/finance/school-finance'));
 await expect(page.getByRole('row').filter({has:page.getByRole('rowheader',{name:/เงินรายหัว/})}).getByText('▲ เพิ่ม 2,000.00',{exact:false}).first()).toBeVisible();
 expect(historyCalls).toBe(1);
 if(errors.length)throw new Error(errors.join('\n'));
 console.log('PASS inline history: increase and decrease shown directly in all three money columns on first report date');
}finally{await browser.close();await server.close();}
