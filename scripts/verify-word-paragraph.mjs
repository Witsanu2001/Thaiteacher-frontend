import assert from 'node:assert/strict';
import{createServer}from'vite';import{chromium}from'@playwright/test';
const s=await createServer({server:{host:'127.0.0.1',port:0}});await s.listen();const b=await chromium.launch({channel:'chromium',headless:true});
try{
 const p=await b.newPage({viewport:{width:1280,height:900}});
 await p.goto(s.resolvedUrls.local[0]+'scripts/fixtures/ai-word-editor.html');
 const e=p.locator('[contenteditable="true"]').first();await e.waitFor();await e.focus();await e.press('Control+Home');
 await p.getByRole('button',{name:'ตั้งค่าย่อหน้าและตำแหน่ง Tab ↗',exact:true}).click();
 const dialog=p.locator('[data-docx-dialog="paragraph"]');await dialog.waitFor();
 for(const width of [1280,768,390]){
  await p.setViewportSize({width,height:900});
  const metrics=await dialog.evaluate(d=>({width:d.getBoundingClientRect().width,selects:[...d.querySelectorAll('select')].map(e=>({image:getComputedStyle(e).backgroundImage,repeat:getComputedStyle(e).backgroundRepeat}))}));
  assert.ok(metrics.width<=Math.min(960,width-20));
  assert.ok(metrics.selects.length>0);for(const select of metrics.selects){assert.equal(select.image,'none');assert.equal(select.repeat,'no-repeat');}
 }
 console.log('PASS: Word paragraph dialog fits desktop/tablet/mobile and dropdown arrows do not tile');
}finally{await b.close();await s.close();}
