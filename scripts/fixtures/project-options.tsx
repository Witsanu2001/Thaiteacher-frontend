import {useState} from "react";
import {createRoot} from "react-dom/client";
import ProjectOptionSelect from "../../src/modules/projects/components/ProjectOptionSelect";
import {setStorageUser} from "../../src/shared/funtion/scopedStorage";
import "../../src/shared/index.css";
setStorageUser("fixture-project-options");
function Fixture(){
 const [value,setValue]=useState("วิชาการ");
 const school=new URLSearchParams(location.search).get("school")||"one";
 return <><ProjectOptionSelect label="ฝ่าย / กลุ่มงาน" value={value} onChange={setValue} options={["วิชาการ"," วิชาการ ","ฝ่ายบริหาร"]} storageKey={`school-project-options:${school}:departments`}/><p data-testid="following-content">กิจกรรมในโครงการ</p></>;
}
createRoot(document.getElementById("root")!).render(<Fixture/>);
