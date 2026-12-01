import {useState} from "react";
import {createRoot} from "react-dom/client";
import AiDocumentComposer from "../../src/modules/gimini-ai/components/AiDocumentComposer";
import {FinanceReadOnlyContext} from "../../src/shared/FinanceAccess";
import "../../src/shared/index.css";

const key="ai-word-browser-fixture:self";
if(!localStorage.getItem(`thaiteacher-ai-document:${key}`))localStorage.setItem(`thaiteacher-ai-document:${key}`,JSON.stringify({title:"บันทึกข้อความทดสอบ",blocks:[
 {kind:"paragraph",text:"ส่วนราชการ โรงเรียนตัวอย่าง",rows:[]},
 {kind:"paragraph",text:"เรื่อง ขออนุมัติซ่อมบำรุงคอมพิวเตอร์",rows:[]},
 {kind:"paragraph",text:"เรียน ผู้อำนวยการโรงเรียน\nขออนุมัติซ่อมบำรุงคอมพิวเตอร์เพื่อใช้ในการเรียนการสอน",rows:[]},
 {kind:"table",text:"รายละเอียดค่าใช้จ่าย",rows:[["รายการ","จำนวนเงิน"],["ซ่อมคอมพิวเตอร์","1,500.00"]]},
 {kind:"signature",text:"ลงชื่อ [ระบุชื่อ]\nตำแหน่ง ครู",rows:[]},
]}));
function Fixture(){const[open,setOpen]=useState(true);return <FinanceReadOnlyContext.Provider value={new URLSearchParams(location.search).has("readonly")}><button type="button" onClick={()=>setOpen(true)}>เปิดร่าง Word</button>{open&&<AiDocumentComposer endpoint="/fixture-ai" getAccessToken={async()=>"fixture-token"} storageKey="ai-word-browser-fixture" aiEnabled onClose={()=>setOpen(false)}/>}</FinanceReadOnlyContext.Provider>}
createRoot(document.getElementById("root")!).render(<Fixture/>);
