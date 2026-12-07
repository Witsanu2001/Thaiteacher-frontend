import {createServer} from 'vite';
import {chromium,expect} from '@playwright/test';
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();
const browser=await chromium.launch({channel:'chromium',headless:true});
try{
 const page=await browser.newPage();await page.route('**/api/v1/**',r=>r.fulfill({json:{items:[],nextCursor:'',canPublish:false}}));await page.goto(server.resolvedUrls.local[0]+'scripts/fixtures/template-library.html');
 const result=await page.evaluate(async()=>{
  const {buildAiDocument,fillCashbookTemplate,JSZip,templatePreviewData}=window.cashbookTest;
  const raw=await buildAiDocument({title:'{{school}}',blocks:[{kind:'paragraph',text:'{{startDate}} – {{endDate}}',rows:[]},{kind:'table',text:'',rows:[['รายการ','รายจ่าย','คงเหลือ'],['{{item.description}}','{{item.expense}}','{{item.balance}}']]}]});
  const original=Array.from(raw).join(',');
  const entry={id:'real',date:'2026-12-07',kind:'expense',amount:777,description:'รายการจริงของวัดพุฒ',category:'รายหัว',account:'bank',documentNo:'',party:'',note:''};
  const outputs=[];
  for(const input of [[entry],[]]){
   const context=templatePreviewData(input,2570,'register',new Map([['real',4567]]));
   const filled=await fillCashbookTemplate(raw,'register',context.entries,'โรงเรียนวัดพุฒ',2570,'',context.balances);
   outputs.push({sample:context.sample,xml:await(await JSZip.loadAsync(filled)).file('word/document.xml').async('string')});
  }
  return {outputs,unchanged:original===Array.from(raw).join(','),single:templatePreviewData([],2570,'single').entries.length};
 });
 expect(result.outputs[0].sample).toBe(false);expect(result.outputs[0].xml).toContain('โรงเรียนวัดพุฒ');expect(result.outputs[0].xml).toContain('รายการจริงของวัดพุฒ');expect(result.outputs[0].xml).toContain('777.00');expect(result.outputs[0].xml).toContain('4,567.00');expect(result.outputs[0].xml).not.toContain('{{');
 expect(result.outputs[1].sample).toBe(true);expect(result.outputs[1].xml).toContain('โรงเรียนวัดพุฒ');expect(result.outputs[1].xml).toContain('ตัวอย่างซื้อวัสดุการเรียน');expect(result.outputs[1].xml).not.toContain('{{');expect(result.unchanged).toBe(true);expect(result.single).toBe(1);
 console.log('PASS actual viewer school/entries/balances in preview, sample fallback, no raw placeholders, template unchanged, single mode fallback');
}finally{await browser.close();await server.close();}
