import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import ProjectReportPage from '../../src/modules/projects/components/ProjectReportPage';
import '../../src/shared/index.css';
const project={id:'photos',fiscalYear:2569,name:'โครงการทดสอบภาพกิจกรรม',owner:'ครูทดสอบ',department:'วิชาการ',report:JSON.parse(localStorage.getItem('photos-report')||'null')||undefined,activities:[{id:'a',name:'กิจกรรมทดสอบภาพ',allocations:[]}]};
function App(){const [saved,setSaved]=useState('');return <><output>{saved}</output><ProjectReportPage project={project} school="โรงเรียนทดสอบ" provinceStorageKey="photos-test" expenses={[]} readOnly={false} onClose={()=>{}} onSave={async details=>{localStorage.setItem('photos-report',JSON.stringify(details));setSaved('บันทึกแล้ว');}}/></>;}
createRoot(document.getElementById('root')!).render(<App/>);
