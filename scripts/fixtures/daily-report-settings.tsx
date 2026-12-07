import { createRoot } from "react-dom/client";
import type { User } from "firebase/auth";
import DailyReportSettingsPage from "../../src/modules/schoolFinance/DailyReportSettingsPage";
import { FinancePageContext, type FinancePageState } from "../../src/modules/schoolFinance/const/financePageState";
import { FinanceReadOnlyContext } from "../../src/shared/FinanceAccess";
import "../../src/shared/index.css";
const value = { user: { uid: "fixture-owner", getIdToken: async () => "fixture-token" } as User, school: "โรงเรียนตัวอย่าง", demo: false } as FinancePageState;
createRoot(document.getElementById("root")!).render(<FinanceReadOnlyContext.Provider value={location.search.includes("readonly")}><FinancePageContext.Provider value={value}><DailyReportSettingsPage /></FinancePageContext.Provider></FinanceReadOnlyContext.Provider>);
