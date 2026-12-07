import {createRoot} from "react-dom/client";
import {MemoryRouter} from "react-router-dom";
import type {User} from "firebase/auth";
import BudgetHistoryModal from "../../src/modules/schoolFinance/components/BudgetHistoryModal";
import "../../src/shared/index.css";
const user={getIdToken:async()=>"fixture-token"} as User;
createRoot(document.getElementById("root")!).render(<MemoryRouter><BudgetHistoryModal user={user} date="2026-12-06" rowIndex={3} rowName="เงินรายหัว" onClose={()=>{}}/></MemoryRouter>);
