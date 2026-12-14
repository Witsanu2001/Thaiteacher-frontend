import axios from "axios";
import type { User } from "firebase/auth";
import type { BalanceRow, BudgetActivity } from "../../shared/funtion/types";

export type BudgetChange = { rowId?: string; rowIndex: number; before: BalanceRow | null; after: BalanceRow | null };
export type BudgetHistoryEvent = { id: string; activity: BudgetActivity; changes: BudgetChange[] };
export type BudgetHistoryPage = { events: BudgetHistoryEvent[]; next?: string };
export async function loadBudgetHistory(user: User, date: string, row: number | "all", cursor?: string, viewAsUid?: string): Promise<BudgetHistoryPage> {
  const params = new URLSearchParams({ historyDate: date, row: String(row) });
  if (cursor) params.set("cursor", cursor);
  if (viewAsUid) params.set("viewAsUid", viewAsUid);
  const response = await axios.get<BudgetHistoryPage>(`${import.meta.env.VITE_API_URL ?? ""}/api/v1/schools/finance/budget-reports?${params}`, { headers: { Authorization: `Bearer ${await user.getIdToken()}` }, thaiTeacherFresh: true });
  if (!response.data || !Array.isArray(response.data.events)) throw new Error("budget_history_backend_outdated");
  return response.data;
}
