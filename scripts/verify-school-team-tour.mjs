import {createServer} from 'vite';
import {chromium,expect} from '@playwright/test';
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();
const browser=await chromium.launch({channel:'chromium',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});let writes=0;
 await page.route('**/api/v1/users/school/**',route=>{if(route.request().method()!=='GET')writes++;return route.fulfill({json:{schoolId:'fixture',schoolName:'โรงเรียนตัวอย่าง',isOwner:true,limit:10,schoolPaymentMode:'owner_pays',invitationPolicyVersion:2,monthlyPriceSatang:9900,members:[{uid:'fixture',displayName:'ครู ตัวอย่าง',email:'fixture@example.test',owner:true}],invitations:[]}});});
 await page.goto(server.resolvedUrls.local[0]+'scripts/fixtures/school-team-tour.html');
 await expect(page.getByText('ครู ตัวอย่าง',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'แนะนำการใช้งาน',exact:true}).click();
 for(const [i,title] of ['ใช้ข้อมูลโรงเรียนร่วมกัน','ตรวจรายชื่อและสิทธิ์','กรอกอีเมลแล้วสร้างคำเชิญ','ส่งลิงก์หรือ QR ให้ผู้รับ'].entries()){
  await expect(page.locator('#tour-title')).toHaveText(title);
  if(i===2)await expect(page.getByRole('button',{name:'สร้างคำเชิญ',exact:true})).toHaveAttribute('aria-disabled','true');
  if(i===3){
   await expect(page.getByRole('textbox',{name:'ลิงก์คำเชิญตัวอย่าง',exact:true})).toHaveValue(/\/invite\?example=school-team$/);
   await expect(page.getByRole('img',{name:'QR ตัวอย่างสำหรับสอนส่งคำเชิญ',exact:true})).toBeVisible();
   await expect(page.getByRole('button',{name:'คัดลอกลิงก์เชิญ',exact:true})).toBeDisabled();
   await expect(page.getByText('ตัวอย่างเท่านั้น ไม่ใช่คำเชิญจริง และใช้เข้าร่วมโรงเรียนไม่ได้',{exact:true})).toBeVisible();
  }
  await page.getByRole('button',{name:i===3?'เสร็จสิ้น':'ถัดไป',exact:false}).click();
 }
 expect(writes).toBe(0);await expect(page.locator('#tour-title')).toHaveCount(0);
 await expect(page.getByRole('region',{name:'ตัวอย่างการส่งคำเชิญ',exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'สร้างคำเชิญ',exact:true})).not.toHaveAttribute('aria-disabled');
 console.log('PASS real school-team four-step tour, targeted member/invite/share sections, no invitation created, action restored after tour');
}finally{await browser.close();await server.close();}
