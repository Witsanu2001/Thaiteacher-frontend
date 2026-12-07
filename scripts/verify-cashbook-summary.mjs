import {createServer} from 'vite';
import {chromium,expect} from '@playwright/test';
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();
const browser=await chromium.launch({channel:'chromium',headless:true});
try{
 const page=await browser.newPage();await page.route('**/api/v1/**',r=>r.fulfill({json:{items:[],nextCursor:'',canPublish:false}}));
 await page.goto(server.resolvedUrls.local[0]+'scripts/fixtures/template-library.html');
 const result=await page.evaluate(async()=>{
  const {buildAiDocument,fillCashbookTemplate,JSZip}=window.cashbookTest;
  const bytes=await buildAiDocument({title:'{{school}}',blocks:[{kind:'table',text:'',rows:[['วันที่','เลขที่เอกสาร','รายการ','รายรับ (บาท)','รายจ่าย (บาท)','คงเหลือ (บาท)','หมายเหตุ'],['{{item.date}}','{{item.documentNo}}','{{item.description}}','{{item.income}}','{{item.expense}}','{{item.balance}}','{{item.note}}'],['รวมทั้งสิ้น','','','{{totalIncome}}','{{totalExpense}}','{{totalIncome}}','{{totalExpense}}']]}]});
  const zip=await JSZip.loadAsync(bytes),ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const doc=new DOMParser().parseFromString(await zip.file('word/document.xml').async('string'),'application/xml');
  const footer=[...doc.getElementsByTagNameNS(ns,'tr')].at(-1),cells=[...footer.children].filter(e=>e.localName==='tc');
  let pr=cells[0].getElementsByTagNameNS(ns,'tcPr')[0];if(!pr){pr=doc.createElementNS(ns,'w:tcPr');cells[0].prepend(pr);}const span=doc.createElementNS(ns,'w:gridSpan');span.setAttributeNS(ns,'w:val','3');pr.append(span);cells[1].remove();cells[2].remove();
  zip.file('word/document.xml',new XMLSerializer().serializeToString(doc));
  const amounts=[9000,16305.3,2034,1300,9595,3440,1000,10000];
  const entries=amounts.map((amount,i)=>({id:String(i),date:`2026-11-${String(28-i).padStart(2,'0')}`,kind:'expense',amount,category:'เงินรายหัว',account:'bank',documentNo:'',description:'รายจ่าย',party:'',note:i===0?'กิจกรรม: ซื้ออุปกรณ์':'หมายเหตุ'}));
  entries.push({...entries[0],id:'income',date:'2026-11-02',kind:'income',amount:164700,note:''});
  const output=await fillCashbookTemplate(await zip.generateAsync({type:'uint8array'}),'register',entries,'โรงเรียนทดสอบ',2570,'',new Map([['0',214777.64]]));
  const xml=await(await JSZip.loadAsync(output)).file('word/document.xml').async('string');const filled=new DOMParser().parseFromString(xml,'application/xml');
  return {footer:[...[...filled.getElementsByTagNameNS(ns,'tr')].at(-1).children].filter(e=>e.localName==='tc').map(c=>c.textContent),xml};
 });
 expect(result.footer).toEqual(['รวมทั้งสิ้น','164,700.00','52,674.30','214,777.64','']);
 expect(result.xml).not.toContain('กิจกรรม:');expect(result.xml).toContain('ซื้ออุปกรณ์');
 console.log('PASS merged summary maps income/expense/closing balance correctly, clears duplicate totals in notes, strips activity prefix only');
}finally{await browser.close();await server.close();}
