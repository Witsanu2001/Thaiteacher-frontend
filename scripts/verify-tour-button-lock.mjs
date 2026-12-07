import {createServer} from 'vite';
import {chromium,expect} from '@playwright/test';
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();
const browser=await chromium.launch({channel:'chromium',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.goto(server.resolvedUrls.local[0]+'scripts/fixtures/usage-help.html');
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('thaiteacher:start-tour',{detail:{path:'/finance/school-finance',step:4}})));
 const action=page.getByRole('button',{name:'บันทึกทดสอบ',exact:true});
 await expect(action).toHaveAttribute('aria-disabled','true');
 expect(await action.evaluate(el=>getComputedStyle(el).backgroundColor)).toBe('rgb(219, 234, 254)');
 const box=await action.boundingBox();await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
 await action.focus();await page.keyboard.press('Enter');await page.keyboard.press('Space');
 expect(await page.evaluate(()=>document.body.dataset.tourActionClicks||'0')).toBe('0');
 const next=page.getByRole('button',{name:/ถัดไป/});await expect(next).toHaveClass(/bg-emerald-600/);await next.click();
 await page.getByRole('button',{name:'ปิดคำแนะนำ',exact:true}).click();
 await expect(action).not.toHaveAttribute('aria-disabled');
 await action.click();expect(await page.evaluate(()=>document.body.dataset.tourActionClicks)).toBe('1');
 console.log('PASS primary action pale blue and blocked by mouse/keyboard during tour; green Next works; normal action restored after close');
}finally{await browser.close();await server.close();}
