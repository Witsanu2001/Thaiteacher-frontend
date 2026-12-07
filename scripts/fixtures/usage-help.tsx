import {createRoot} from "react-dom/client";
import {MemoryRouter,Routes,Route,useLocation} from "react-router-dom";
import type {User} from "firebase/auth";
import UsageHelp from "../../src/shared/components/UsageHelp";
import GuidedTour from "../../src/shared/components/GuidedTour";
import HelpGuidePage from "../../src/modules/help/HelpGuidePage";
import {pageTours} from "../../src/shared/const/tourContent";
import "../../src/shared/index.css";
const user={uid:"help-fixture",getIdToken:async()=>"fixture-token"} as User;
const aiAllowed=new URLSearchParams(location.search).get("ai")!=="0";
function Screen(){const {pathname}=useLocation();const page=pageTours[pathname];return <main className="p-8"><h1 data-tour="page-title">{page?.name}</h1><button type="button" className="bg-blue-700 p-3 text-white" onClick={()=>{document.body.dataset.tourActionClicks=String(Number(document.body.dataset.tourActionClicks||0)+1);}}>บันทึกทดสอบ</button>{page?.steps.map((step,index)=><button type="button" data-tour={step.target} key={index} className="m-2 block rounded border p-2">{step.title}</button>)}</main>;}
function Fixture(){return <><Routes><Route path="/guide" element={<HelpGuidePage onMenu={()=>{}}/>}/><Route path="*" element={<Screen/>}/></Routes><UsageHelp user={user} aiAllowed={aiAllowed}/><GuidedTour accountKey="help-fixture" autoStart={false} aiAllowed={aiAllowed}/></>;}
createRoot(document.getElementById("root")!).render(<MemoryRouter initialEntries={["/finance/school-finance"]}><Fixture/></MemoryRouter>);
