import {createRoot} from "react-dom/client";
import GuidedTour from "../../src/shared/components/GuidedTour";
import {MemoryRouter} from "react-router-dom";
import IncomeExpensePage from "../../src/modules/income-expense/IncomeExpensePage";
import {scopedStorage,setStorageUser} from "../../src/shared/funtion/scopedStorage";
import "../../src/shared/index.css";
const school="โรงเรียนตัวอย่าง";
setStorageUser("income-expense-fixture");
const categories=["เงินอุดหนุนรายหัว","เงินรายได้สถานศึกษา"];
const reports=[
 {date:"2026-09-30",rows:[{name:categories[0],cash:100,bank:0,government:0,note:""},{name:categories[1],cash:500,bank:0,government:0,note:""}]},
 {date:"2026-11-03",rows:[{name:categories[0],cash:1100,bank:0,government:0,note:""},{name:categories[1],cash:300,bank:0,government:0,note:""}]},
];
scopedStorage.setItem("school-finances-v2",JSON.stringify([{name:school,reports}]));
scopedStorage.setItem(`school-cashbook:${school}`,JSON.stringify([
 {id:"one",date:"2026-11-01",kind:"income",category:categories[0],account:"bank",documentNo:"INC-01",description:"รับเงินอุดหนุน",amount:1000,party:"โรงเรียน",note:""},
 {id:"two",date:"2026-11-03",kind:"expense",category:categories[1],account:"cash",documentNo:"EXP-02",description:"ซื้อกระดาษ",amount:200,party:"ร้านค้า",note:"ซื้อกระดาษ A4"},
 {id:"old",date:"2025-11-03",kind:"income",category:categories[0],account:"cash",documentNo:"OLD",description:"รายการปีก่อน",amount:999,party:"",note:""},
]));
createRoot(document.getElementById("root")!).render(<MemoryRouter initialEntries={["/finance/income-expense"]}><div className="p-4" style={location.search.includes("clipped") ? {transform:"translateY(0)",height:"80dvh",overflow:"hidden"} : undefined}><IncomeExpensePage school={school} categories={categories} fiscalYear={2570} reports={new URLSearchParams(location.search).has("noPrevious") ? [{date:"2024-09-30",rows:reports[0].rows},reports[1]] : reports} demo initialCategory={new URLSearchParams(location.search).get("category") || undefined}/></div><GuidedTour accountKey="modal-coach-fixture" autoStart={false} aiAllowed/></MemoryRouter>);
