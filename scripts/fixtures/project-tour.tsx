import {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import type {User} from 'firebase/auth';
import ProjectWorkspacePage from '../../src/modules/projects/ProjectWorkspacePage';
import GuidedTour from '../../src/shared/components/GuidedTour';
import {FinancePageContext} from '../../src/modules/schoolFinance/const/financePageState';
import '../../src/shared/index.css';
const report={date:'2026-12-10',rows:[{name:'เงินรายหัว',cash:0,bank:5000,government:0,note:''}]};
function Fixture(){const [tour,setTour]=useState(false);useEffect(()=>{const listener=(e:Event)=>setTour((e as CustomEvent).detail.active);window.addEventListener('thaiteacher:tour-active',listener);return()=>window.removeEventListener('thaiteacher:tour-active',listener);},[]);return <MemoryRouter initialEntries={['/finance/projects?projectId=real&report=1']}><FinancePageContext.Provider value={{school:'โรงเรียนทดสอบ',schoolKey:'fixture',fiscalYear:2570,user:{uid:'tour-fixture',getIdToken:async()=> 'fixture'} as User,demo:false,tourActive:tour,yearReports:[report],allReports:[report],report,reportFormDate:report.date,categories:['เงินรายหัว'],importMessage:'',onNavigate:()=>{},overview:null}}><h1 data-tour="page-title">โครงการ</h1><ProjectWorkspacePage/></FinancePageContext.Provider><GuidedTour accountKey="project-tour-fixture" autoStart={false}/></MemoryRouter>;}
createRoot(document.getElementById('root')!).render(<Fixture/>);
