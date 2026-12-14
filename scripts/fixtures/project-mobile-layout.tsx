import Header from "../../src/shared/Header";
import {createRoot} from "react-dom/client";
import {MemoryRouter} from "react-router-dom";
import type {User} from "firebase/auth";
import ProjectWorkspacePage from "../../src/modules/projects/ProjectWorkspacePage";
import {FinancePageContext} from "../../src/modules/schoolFinance/const/financePageState";
import "../../src/shared/index.css";
const report={date:"2026-12-07",rows:[{name:"เงินรายหัว",cash:0,bank:5000,government:0,note:""}]};
createRoot(document.getElementById("root")!).render(<MemoryRouter><div className="dark"><Header active="โครงการ" subtitle="28 โครงการ" onMenu={()=>{}} dark={true} onToggleDark={()=>{}} fiscalYear={2570} fiscalYears={[2570]} onFiscalYearChange={()=>{}} onCreateFiscalYear={async()=>undefined} aiAllowed={true}/><main className="app-page"><FinancePageContext.Provider value={{school:"โรงเรียนทดสอบ",schoolKey:"fixture",fiscalYear:2570,user:{uid:"expense-fixture",getIdToken:async()=>"fixture"} as User,demo:false,tourActive:false,yearReports:[report],allReports:[report],report,reportFormDate:report.date,categories:["เงินรายหัว"],importMessage:"",onNavigate:()=>{},overview:null}}><ProjectWorkspacePage/></FinancePageContext.Provider></main></div></MemoryRouter>);
