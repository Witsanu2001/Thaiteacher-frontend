import {createServer} from 'vite';
import {chromium,expect} from '@playwright/test';
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();
const browser=await chromium.launch({channel:'chromium',headless:true});
try {
 const page=await browser.newPage();
 for(const [width,height] of [[1032,1376],[1376,1032],[768,1024],[1440,1000],[390,844]]){
  await page.setViewportSize({width,height});
  await page.goto(`${server.resolvedUrls.local[0]}scripts/fixtures/sidebar-responsive.html`);
  const sidebar=page.locator('aside');
  if(width>=768&&width<1400){
   await expect(sidebar).toHaveCSS('width','80px');
   await expect(sidebar.locator('img[src*="logo_thaiteacher_new"]')).toBeVisible();
   await expect(sidebar.getByRole('navigation').getByRole('button',{name:'โครงการ',exact:true})).toBeVisible();
   await expect(sidebar.getByRole('navigation').getByText('โครงการ',{exact:true})).toBeHidden();
   await sidebar.getByRole('button',{name:'บัญชี ครู ตัวอย่าง',exact:true}).click();
   await expect(page.locator('#sidebar-settings-list')).toBeVisible();
   await expect(page.locator('#sidebar-settings-list').getByText('ครู ตัวอย่าง',{exact:true})).toBeVisible();
   const manual=page.getByRole('link',{name:'คู่มือการใช้งาน (PDF)',exact:true});await expect(manual).toBeVisible();await expect(manual).toHaveAttribute('target','_blank');if(width===1032){const url=new URL(await manual.getAttribute('href'),page.url());const response=await page.request.get(url.href);expect(response.ok()).toBe(true);expect((await response.body()).subarray(0,5).toString()).toBe('%PDF-');}
   const bounds=await page.locator('#sidebar-settings-list').boundingBox();expect(bounds.x+bounds.width).toBeLessThanOrEqual(width);
  }else if(width>=1400){await expect(sidebar).toHaveCSS('width','256px');await expect(sidebar.getByRole('navigation').getByText('โครงการ',{exact:true})).toBeVisible();}
  else{await expect.poll(async()=> (await sidebar.boundingBox()).x).toBeLessThan(0);}
  console.log(`PASS ${width}x${height}`);
 }
}finally{await browser.close();await server.close();}

