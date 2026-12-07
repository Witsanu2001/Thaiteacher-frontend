import {useRef,useState} from "react";
import {createRoot} from "react-dom/client";
import ProjectEditor from "../../src/modules/projects/components/ProjectEditor";
import type {SchoolProject} from "../../src/modules/projects/const/projectModel";
import ThaiDatePicker from "../../src/shared/components/ThaiDatePicker";
import {useModalViewport} from "../../src/shared/funtion/useModalViewport";
import "../../src/shared/index.css";
function Fixture(){
 useModalViewport();
 const [open,setOpen]=useState(false);const [date,setDate]=useState("2026-12-01");const dialog=useRef<HTMLDialogElement>(null);
 const [draft,setDraft]=useState<SchoolProject>({id:"fixture",name:"โครงการทดสอบ",department:"วิชาการ",owner:"ครูทดสอบ",fiscalYear:2570,activities:Array.from({length:8},(_,i)=>({id:`a${i}`,name:`กิจกรรม ${i+1}`,allocations:[]}))});
 return <div style={{transform:"translateY(0)",height:"60dvh",overflow:"hidden",padding:16}}>
  <button onClick={()=>setOpen(true)}>เปิดโครงการ</button><button onClick={()=>dialog.current?.showModal()}>เปิด native dialog</button>
  {open&&<ProjectEditor draft={draft} categories={["เงินรายได้สถานศึกษา"]} onChange={setDraft} onClose={()=>setOpen(false)} onSave={()=>setOpen(false)} hasExpense={()=>false} demo saving={false} isEditing={false}/>}
  <dialog ref={dialog} className="fixed inset-0 m-auto w-[500px] overflow-auto rounded-xl bg-white p-4"><h2>ทดสอบ native dialog</h2><div style={{height:200}}/><ThaiDatePicker value={date} onChange={setDate}/><div style={{height:500}}/><button onClick={()=>dialog.current?.close()}>ปิด native dialog</button></dialog>
 </div>
}
createRoot(document.getElementById("root")!).render(<Fixture/>);
