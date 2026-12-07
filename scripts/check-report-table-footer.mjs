import assert from 'node:assert/strict';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
const server=await createServer({server:{middlewareMode:true}});
try{
 const {ReportBlockView}=await server.ssrLoadModule('/src/shared/components/ReportPageCanvas.tsx');
 const {appendReportSheets}=await server.ssrLoadModule('/src/modules/exports/const/reportExcelSheet.ts');
 const {buildReportWord}=await server.ssrLoadModule('/src/modules/exports/const/buildReportWord.ts');
 const rows=[{name:'รายการทดสอบ',cash:0,bank:1250,government:0,note:''}];
 for(const showZero of [true,false]){
  const block={id:'table',type:'table',tableTotalLabel:'ยอดรวมสุทธิ',tableTotalNote:'ตรวจสอบแล้ว',tableShowZero:showZero,tableHeaderAligns:['left','center','right','left'],tableBodyAligns:['center','left','center','right'],tableTotalAligns:['right','center','left','center']};
  const layout={pages:[{id:'page',rows:[{id:'row',columns:1,blocks:[block]}]}]};
  const html=renderToStaticMarkup(React.createElement(ReportBlockView,{block,date:'2026-12-07',rows}));
  assert.ok(html.includes('ยอดรวมสุทธิ'));assert.ok(html.includes('ตรวจสอบแล้ว'));assert.equal(html.includes('>0.00<'),showZero);assert.ok(html.includes('1,250.00'));
  const book=new ExcelJS.Workbook();appendReportSheets(book,layout,'2026-12-07',rows);
  const sheet=book.worksheets[0];assert.equal(sheet.getCell('A3').value,'ยอดรวมสุทธิ');assert.equal(sheet.getCell('F3').value,'ตรวจสอบแล้ว');assert.equal(sheet.getCell('B3').value,showZero?0:'');assert.equal(sheet.getCell('C3').value,1250);
  assert.equal(sheet.getCell('A1').alignment.horizontal,'left');assert.equal(sheet.getCell('C2').alignment.horizontal,'center');assert.equal(sheet.getCell('A3').alignment.horizontal,'right');assert.equal(sheet.getCell('C3').alignment.horizontal,'left');
  const blob=await buildReportWord({school:'โรงเรียนทดสอบ',date:'2026-12-07',rows,layout,config:{}});
  const zip=await JSZip.loadAsync(await blob.arrayBuffer());const xml=await zip.file('word/document.xml').async('string');
  assert.ok(xml.includes('ยอดรวมสุทธิ'));assert.ok(xml.includes('ตรวจสอบแล้ว'));assert.equal(xml.includes('>0.00<'),showZero);assert.ok(xml.includes('1,250.00'));
  assert.match(html,/text-align:right[^>]*>ยอดรวมสุทธิ/);
  const summaryCell=xml.match(/<w:tc>[^]*?ยอดรวมสุทธิ[^]*?<\/w:tc>/)?.[0];assert.ok(summaryCell?.includes('w:val="right"'));
 }
 console.log('PASS custom footer text/note and zero display in preview, Word and Excel; nonzero totals unchanged');
}finally{await server.close();}
