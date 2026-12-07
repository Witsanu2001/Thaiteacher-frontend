import {ActorDisplayNamesContext} from "../../src/shared/ActorDisplayNames";
import type {User} from "firebase/auth";
import {createRoot} from "react-dom/client";
import {createMemoryRouter,RouterProvider} from "react-router-dom";
import SchoolFinancePage from "../../src/modules/schoolFinance/SchoolFinancePage";
import {useFinancePage} from "../../src/modules/schoolFinance/const/financePageState";
import {scopedStorage,setStorageUser} from "../../src/shared/funtion/scopedStorage";
import {demoSchoolName} from "../../src/features/auth/demoFinanceStore";
import "../../src/shared/index.css";
setStorageUser("report-setup-fixture");
if(!scopedStorage.getItem("school-finances-v2"))scopedStorage.setLocalItem("school-finances-v2",JSON.stringify([{name:demoSchoolName,reports:[]}]));
function Overview(){return <>{useFinancePage().overview}</>}
const router=createMemoryRouter([{path:"/finance",element:<SchoolFinancePage user={{uid:"inline-fixture",getIdToken:async()=>"fixture-token"} as User} onMenu={()=>{}} dark={false} onToggleDark={()=>{}} onNavigate={()=>{}} initialSchoolName={demoSchoolName}/>,children:[{path:"school-finance",element:<Overview/>},{path:"income-expense",element:<div>หน้ารายรับรายจ่ายทดสอบ</div>}]}],{initialEntries:["/finance/school-finance"]});
Object.assign(window,{fixtureRouter:router});
createRoot(document.getElementById("root")!).render(<ActorDisplayNamesContext.Provider value={{fixture:"ครู ตัวอย่าง"}}><RouterProvider router={router}/></ActorDisplayNamesContext.Provider>);
