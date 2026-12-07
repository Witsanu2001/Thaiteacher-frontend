import ReportDatesPage from "../../src/modules/schoolFinance/ReportDatesPage";
import type {User} from "firebase/auth";
import {createRoot} from "react-dom/client";
import {createMemoryRouter,RouterProvider} from "react-router-dom";
import SchoolFinancePage from "../../src/modules/schoolFinance/SchoolFinancePage";
import {useFinancePage} from "../../src/modules/schoolFinance/const/financePageState";
import {scopedStorage,setStorageUser} from "../../src/shared/funtion/scopedStorage";
import {demoSchoolName} from "../../src/features/auth/demoFinanceStore";
import "../../src/shared/index.css";
setStorageUser("report-dates-fixture");
if(!scopedStorage.getItem("school-finances-v2"))scopedStorage.setLocalItem("school-finances-v2",JSON.stringify([{name:demoSchoolName,reports:[]}]));
function Overview(){return <>{useFinancePage().overview}</>}
const router=createMemoryRouter([{path:"/finance",element:<SchoolFinancePage user={{uid:"inline-fixture",getIdToken:async()=>"fixture-token"} as User} onMenu={()=>{}} dark={false} onToggleDark={()=>{}} onNavigate={()=>{}} initialSchoolName={demoSchoolName}/>,children:[{path:"school-finance",element:<Overview/>},{path:"report-dates",element:<ReportDatesPage/>}]}],{initialEntries:["/finance/report-dates"]});
createRoot(document.getElementById("root")!).render(<RouterProvider router={router}/>);
