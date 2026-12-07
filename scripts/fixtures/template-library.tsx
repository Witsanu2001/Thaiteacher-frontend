import {useState} from "react";
import {createRoot} from "react-dom/client";
import type {User} from "firebase/auth";
import TemplateLibrary from "../../src/modules/income-expense/documents/TemplateLibrary";
import CashbookDocuments from "../../src/modules/income-expense/documents/CashbookDocuments";
import {buildAiDocument} from "../../src/modules/gimini-ai/const/buildAiDocument";
import {fillCashbookTemplate} from "../../src/modules/income-expense/documents/cashbookTemplate";
import JSZip from "jszip";
import {templatePreviewData} from "../../src/modules/income-expense/documents/templatePreviewData";
import "../../src/shared/index.css";
const bytes=await buildAiDocument({title:"รายงาน {{school}}",blocks:[{kind:"table",text:"",rows:[["รายการ","ยอด"],["{{item.description}}","{{item.amount}}"]]}]});
Object.assign(window,{libraryBytes:btoa(String.fromCharCode(...bytes)),cashbookTest:{buildAiDocument,fillCashbookTemplate,JSZip,templatePreviewData}});
function Fixture(){
 const [result,setResult]=useState("");
 return <><TemplateLibrary school="โรงเรียนผู้เลือก" fiscalYear={2570} entries={[]} user={{uid:"fixture",getIdToken:async()=>"fixture-token"} as User} mode="register" confirmed={{name:"แบบ.docx",bytes:new Uint8Array(bytes).buffer,savedAt:1}} disabled={false} onSelect={async draft=>{const out=await fillCashbookTemplate(new Uint8Array(draft.bytes),"register",[{id:"entry",date:"2026-12-07",kind:"expense",category:"เงินรายหัว",account:"bank",amount:500,description:"ข้อมูลของโรงเรียนผู้เลือก",documentNo:"",party:"",note:""}],"โรงเรียนผู้เลือก",2570,"");setResult(await (await JSZip.loadAsync(out)).file("word/document.xml")!.async("string"));}}/><output data-testid="selection">{result}</output></>;
}
createRoot(document.getElementById("root")!).render(location.search.includes("workspace")?<CashbookDocuments user={{uid:"fixture",getIdToken:async()=>"fixture-token"} as User} school="โรงเรียนผู้เลือก" fiscalYear={2570} entries={[]} period="" initialPanel="template" onDismiss={()=>{}}/>:<Fixture/>);
