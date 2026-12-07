import assert from "node:assert/strict";
import {readFile,mkdir,writeFile} from "node:fs/promises";
import {chromium} from "@playwright/test";
import ts from "typescript";

const source=await readFile(new URL("../src/shared/funtion/reportPrintGeometry.ts",import.meta.url),"utf8");
const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {reportPrintGeometry,A4_PRINT_PAGE}=await import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));
assert.throws(()=>reportPrintGeometry([{widthPt:NaN,heightPt:800}]),/invalid_report_print_size/);
const css=await readFile(new URL("../src/shared/index.css",import.meta.url),"utf8");
const output=new URL("../tmp/pdfs/print-regression/",import.meta.url);
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:"chromium",headless:true});
try{
 for(const viewport of [{width:390,height:844},{width:1024,height:768}]){
  for(const kind of ["report-single","report","word"]){
   const sizes=kind==="report-single"?[A4_PRINT_PAGE]:kind==="report"?[A4_PRINT_PAGE,A4_PRINT_PAGE]:[A4_PRINT_PAGE,{widthPt:A4_PRINT_PAGE.heightPt,heightPt:A4_PRINT_PAGE.widthPt}];
   const images=sizes.map((size,index)=>{
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${size.widthPt}" height="${size.heightPt}" viewBox="0 0 ${size.widthPt} ${size.heightPt}"><rect width="100%" height="100%" fill="white"/><rect x="8" y="8" width="${size.widthPt-16}" height="${size.heightPt-16}" fill="none" stroke="#1565c0" stroke-width="4"/><text x="32" y="50" font-size="20">PREVIEW PAGE ${index+1}</text><rect x="32" y="80" width="${size.widthPt-64}" height="${size.heightPt-150}" fill="#edf4ff" stroke="black"/><text x="32" y="${size.heightPt-25}" font-size="18">FOOTER MUST REMAIN ON THIS PAGE</text></svg>`;
    return `<section data-report-print-sheet="${index}"><img data-report-print-page="${index}" src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}" style="width:${size.widthPt/0.75}px;max-width:100%;height:auto;display:block"/></section>`;
   }).join("");
   const page=await browser.newPage({viewport});
   const preview=kind==="word"?`<dialog class="word-preview-modal"><header>PREVIEW TOOLBAR</header><div style="overflow:auto;height:300px">${images}</div><div class="word-preview-render-stage">HIDDEN RENDER CONTENT</div></dialog>`:"";
   await page.setContent(`<html><head><style>${css}\n@media print{header{display:none!important}}</style><style>${reportPrintGeometry(sizes)}</style></head><body style="overflow:hidden;height:100vh"><div id="root">APP NAVIGATION MUST NOT PRINT</div>${preview}${kind!=="word"?'<div data-modal-viewport>':""}<div data-report-print-root ${kind==="word"?"data-report-print-only":""}><header>PREVIEW TOOLBAR</header><div style="overflow:auto;height:300px"><div data-report-print-pages>${images}</div></div></div>${kind!=="word"?"</div>":""}</body></html>`);
   if(kind==="word")await page.locator("dialog").evaluate(dialog=>dialog.showModal());
   await page.locator("img").evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
   const name=`${kind}-${viewport.width}`;
   await page.screenshot({path:new URL(`${name}-preview.png`,output).pathname.replace(/^\/([A-Za-z]:)/,"$1"),fullPage:true});
   const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false});
   await writeFile(new URL(`${name}.pdf`,output),pdf);
   const boxes=[...pdf.toString("latin1").matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)];
   assert.equal(boxes.length,sizes.length,`${name}: unexpected extra or missing print page`);
   boxes.forEach((box,index)=>{assert.ok(Math.abs(Number(box[1])-sizes[index].widthPt)<1,`${name}: wrong page width`);assert.ok(Math.abs(Number(box[2])-sizes[index].heightPt)<1,`${name}: wrong page height`);});
   console.log(`${name}: ${boxes.length} pages, correct physical sizes`);
   await page.close();
  }
 }
}finally{await browser.close();}
