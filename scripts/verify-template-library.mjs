import {createServer} from 'vite';
import {chromium,expect} from '@playwright/test';
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();
const browser=await chromium.launch({channel:'chromium',headless:true});
try{
 const page=await browser.newPage();let admin=false,writes=0,downloads=0,deletes=0,rejectDelete=true;
 const meta={id:'a'.repeat(32),name:'แบบโรงเรียน A',description:'ตารางรายรับ–รายจ่าย',mode:'register',createdAt:'2026-12-07'};
 await page.route('**/api/v1/schools/finance/document-templates?**',async route=>{
  const url=new URL(route.request().url());
  expect(route.request().headers().authorization).toBe('Bearer fixture-token');
  if(url.searchParams.get('source')==='schools'&&!url.searchParams.has('id'))return route.fulfill({json:{items:[{...meta,id:'school:other-school',name:'แบบโรงเรียนบ้านไสขาม',sourceUid:'other-school',schoolId:'other-school'}],nextCursor:''}});
  if(route.request().method()==='POST'){writes++;return route.fulfill({json:meta});}
  if(url.searchParams.has('id')){downloads++;return route.fulfill({json:{template:meta,file:{name:'แบบ.docx',base64:await page.evaluate(()=>window.libraryBytes),savedAt:1}}});}
  return route.fulfill({json:{items:[meta,{...meta,id:'c'.repeat(32),name:'แบบโรงเรียน B'}],nextCursor:url.searchParams.has('cursor')?'':'b'.repeat(32),canPublish:admin}});
 });
 const url=server.resolvedUrls.local[0]+'scripts/fixtures/template-library.html';
 await page.goto(url);await expect(page.getByText('แบบโรงเรียน A',{exact:true})).toBeVisible();await expect(page.getByRole('img',{name:'ตัวอย่างหน้าแรก แบบโรงเรียน A',exact:true})).toBeVisible({timeout:30000});
 await expect(page.getByRole('article').filter({hasText:'แบบโรงเรียนบ้านไสขาม'})).toBeVisible();
 await expect(page.getByText('บันทึกแบบปัจจุบันเข้าคลังกลาง',{exact:true})).toHaveCount(0);
 const cards=page.getByRole('article');const first=await cards.nth(0).boundingBox(),second=await cards.nth(1).boundingBox();expect(Math.abs(first.y-second.y)).toBeLessThan(2);expect(second.x).toBeGreaterThan(first.x);
 await cards.first().getByRole('button',{name:'ดูตัวอย่าง',exact:true}).click();
 await expect(page.getByRole('dialog')).toBeVisible();
 await expect(page.getByTestId('selection')).toHaveText('');expect(writes).toBe(0);
 await page.getByRole('button',{name:'ปิดตัวอย่าง Word',exact:true}).click();
 await expect(page.getByRole('dialog')).toHaveCount(0);
 await page.getByRole('button',{name:'ใช้เทมเพลตนี้'}).first().click();
 await expect(page.getByTestId('selection')).toContainText('โรงเรียนผู้เลือก');await expect(page.getByTestId('selection')).toContainText('ข้อมูลของโรงเรียนผู้เลือก');expect(writes).toBe(0);
 await page.getByRole('button',{name:'ถัดไป',exact:true}).click();await expect(page.getByText('หน้า 2',{exact:true})).toBeVisible();
 admin=true;await page.goto(url);
 await page.route('**/api/v1/schools/finance/app-state**',async route=>{const key=new URL(route.request().url()).searchParams.get('key');expect(new URL(route.request().url()).searchParams.get('viewAsUid')).toBe('other-school');return route.fulfill({json:{values:{[key]:JSON.stringify({format:1,name:'ต้นแบบโรงเรียนอื่น.docx',savedAt:1,base64:await page.evaluate(()=>window.libraryBytes)})},versions:{[key]:'v1'}}});});
 const sourceCard=page.getByRole('article').filter({hasText:'แบบโรงเรียนบ้านไสขาม'});
 await expect(sourceCard).toBeVisible();
 await expect(page.getByRole('button',{name:'นำแบบจากโรงเรียนอื่น',exact:true})).toHaveCount(0);
 await sourceCard.getByRole('button',{name:'ใช้เทมเพลตนี้'}).click();
 await expect(page.getByTestId('selection')).toContainText('โรงเรียนผู้เลือก');
 await expect(page.getByText('บันทึกแบบปัจจุบันเข้าคลังกลาง',{exact:true})).toHaveCount(0);
 expect(writes).toBe(0);
 await page.route('**/api/v1/schools/finance/app-state**',route=>route.fulfill({json:{values:{},versions:{}}}));
 await page.goto(url+'?workspace');
 await expect(page.getByRole('combobox',{name:'รูปแบบเอกสาร',exact:true})).toHaveCount(0);
 await expect(page.getByText('แบบจากโรงเรียนต่าง ๆ',{exact:true})).toHaveCount(0);
 await expect(page.getByText('แสดงข้อมูลตัวอย่าง เนื่องจากยังไม่มีรายการ · ไม่บันทึกลงบัญชี',{exact:true})).toHaveCount(0);
 await expect(page.getByLabel('เอกสารต้นฉบับ',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('article').filter({hasText:'แบบโรงเรียน A'})).toBeVisible();
 await page.getByRole('button',{name:'สร้างแบบใหม่',exact:true}).click();
 await expect(page.getByLabel('เอกสารต้นฉบับ',{exact:true})).toBeVisible();
 await expect(page.getByRole('combobox',{name:'รูปแบบเอกสาร',exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'เปลี่ยนเทมเพลต',exact:true})).toHaveCount(0);
 await page.route('**/api/v1/schools/finance/app-state**',async route=>{if(route.request().method()==='DELETE'){deletes++;const body=route.request().postDataJSON();expect(body.key).toBe('word-document:cashbook-template:register:school');expect(body.expectedVersion).toBe('saved-v1');return route.fulfill({status:rejectDelete?409:200,json:rejectDelete?{error:'stale_app_state'}:{ok:true}});}const key=new URL(route.request().url()).searchParams.get('key');return route.fulfill({json:{values:{[key]:JSON.stringify({format:1,name:'แบบที่ยืนยัน.docx',savedAt:1,base64:await page.evaluate(()=>window.libraryBytes)})},versions:{[key]:'saved-v1'}}});});
 await page.reload();
 await expect(page.getByRole('button',{name:'เปลี่ยนเทมเพลต',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'เลือกเทมเพลตที่ต้องการใช้งาน',exact:true})).toHaveCount(0);
 await expect(page.getByText(/ยืนยันแล้ว .*แบบที่ยืนยัน.docx/)).toBeVisible();
 const remove=page.getByRole('button',{name:'ลบเทมเพลตเดิม',exact:true});
 page.once('dialog',dialog=>dialog.dismiss());await remove.click();expect(deletes).toBe(0);
 page.once('dialog',dialog=>dialog.accept());await remove.click();await expect(page.getByText('เทมเพลตมีการเปลี่ยนแปลง กรุณาปิดแล้วเปิดใหม่ก่อนลบ',{exact:true}).first()).toBeVisible();await expect(remove).toBeVisible();
 rejectDelete=false;page.once('dialog',dialog=>dialog.accept());await remove.click();await expect(remove).toHaveCount(0);await expect(page.getByRole('button',{name:'สร้างแบบใหม่',exact:true})).toBeVisible();expect(deletes).toBe(2);
 console.log('PASS gallery before editor, two cards per row, own-school data, pagination, admin import from another school, explicit publication');
}finally{await browser.close();await server.close();}
