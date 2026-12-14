import {loadAppState} from "../../src/config/services/app-state.service";
import {ExportQuotaProvider} from "../../src/shared/components/ExportQuota";
import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {createMemoryRouter,RouterProvider,useNavigate} from 'react-router-dom';
import type {User} from 'firebase/auth';
import SchoolFinancePage from '../../src/modules/schoolFinance/SchoolFinancePage';
import Menu from '../../src/shared/MenuSidebar';
import {pathForPage} from '../../src/shared/menu';
import {useFinancePage} from '../../src/modules/schoolFinance/const/financePageState';
import {setStorageUser} from '../../src/shared/funtion/scopedStorage';
import {FinanceReadOnlyContext} from '../../src/shared/FinanceAccess';
import '../../src/shared/index.css';
setStorageUser('mobile-finance-fixture');
const user={uid:'mobile-fixture',getIdToken:async()=> 'fixture-token'} as User;
if(new URLSearchParams(location.search).has('builder'))await loadAppState(user);
export function Overview(){return <>{useFinancePage().overview}</>}
export function Shell(){const navigate=useNavigate();const [dark,setDark]=useState(false);const nav=(label:string)=>navigate(pathForPage(label));return <div className={dark?'dark':''}><Menu active="ภาพรวมงบประมาณ" onNavigate={nav} mobileOpen={false} onClose={()=>{}} displayName="ครูทดสอบ" accessLabel="ฟรี" accessState="free" onSignOut={()=>{}} isSupperAdmin={false}/><div className="md:pl-20"><SchoolFinancePage user={user} onMenu={()=>{}} dark={dark} onToggleDark={()=>setDark(value=>!value)} onNavigate={nav} initialSchoolName="โรงเรียนทดสอบ" aiAllowed={true}/></div></div>}
const router=createMemoryRouter([{path:'/finance',element:<Shell/>,children:[{path:'school-finance',element:<Overview/>},{path:'projects',element:<div>โครงการจริง</div>},{path:'money-register',element:<div>ทะเบียนคุมเงินจริง</div>},{path:'income-expense',element:<div>รายรับ–รายจ่ายจริง</div>},{path:'report-dates',element:<div>จัดการวันที่จริง</div>},{path:'settings',element:<div>ตั้งค่าจริง</div>},{path:'gimini-ai',element:<div>AI จริง</div>}]}],{initialEntries:['/finance/school-finance']});
Object.assign(window,{fixtureRouter:router});
createRoot(document.getElementById('root')!).render(<FinanceReadOnlyContext.Provider value={new URLSearchParams(location.search).has('readonly')}>{new URLSearchParams(location.search).has("plan")?<ExportQuotaProvider user={user} free={new URLSearchParams(location.search).get("plan")==="free"}><RouterProvider router={router}/></ExportQuotaProvider>:<RouterProvider router={router}/>}</FinanceReadOnlyContext.Provider>);
