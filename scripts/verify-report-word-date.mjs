import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();let browser;
try {
 browser=await chromium.launch({channel:"chromium",headless:true});const page=await browser.newPage();await page.goto(server.resolvedUrls.local[0]);
 const result=await page.evaluate(async()=>{
  const {default:JSZip}=await import('/node_modules/.vite/deps/jszip.js');
  const {refreshReportWord}=await import('/src/modules/report-form/const/refreshReportWord.ts');
  const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const cell=t=>`<w:tc><w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t>${t}</w:t></w:r></w:p></w:tc>`;
  const row=values=>`<w:tr>${values.map(cell).join('')}</w:tr>`;
  const xml=`<w:document xmlns:w="${W}"><w:body><w:p><w:r><w:t>ประจำวันที่ 23 เดือน พฤศจิกายน พ.ศ. 2569</w:t></w:r></w:p><w:tbl><w:tblPr><w:tblW w:w="9000"/></w:tblPr>${row(['ประเภท','เงินสด','เงินฝาก','เงินฝากราชการ','รวม','หมายเหตุ'])}${row(['เงินรายได้','1.00','2.00','0.00','3.00','เก่า'])}${row(['รวมทั้งสิ้น','1','2','0','3',''])}</w:tbl><w:p><w:r><w:t>ชื่อผู้ลงนามที่จัดไว้</w:t></w:r></w:p></w:body></w:document>`;
  const zip=new JSZip();zip.file('word/document.xml',xml);zip.file('word/styles.xml','preserve-styles');
  const source=await zip.generateAsync({type:'arraybuffer'});
  const output=await refreshReportWord(source,'2026-12-01',[{name:'เงินรายได้',cash:400,bank:500,government:0,note:'รายการใหม่\nบรรทัดสอง'}]);
  const result=await JSZip.loadAsync(output);return {xml:await result.file('word/document.xml').async('string'),styles:await result.file('word/styles.xml').async('string'),original:await (await JSZip.loadAsync(source)).file('word/document.xml').async('string')};
 });
 assert.match(result.xml,/1 เดือน ธันวาคม พ.ศ. 2569/);assert.doesNotMatch(result.xml,/พฤศจิกายน|เก่า/);assert.match(result.xml,/400.00/);assert.match(result.xml,/900.00/);assert.match(result.xml,/รายการใหม่/);assert.match(result.xml,/<w:br/);assert.match(result.xml,/9000/);assert.match(result.xml,/ชื่อผู้ลงนามที่จัดไว้/);assert.equal(result.styles,'preserve-styles');assert.match(result.original,/23 เดือน พฤศจิกายน/);
 console.log('PASS: selected December report replaces old date, balances and notes; layout, signatures and source preserved');
} finally {await browser?.close();await server.close();}

