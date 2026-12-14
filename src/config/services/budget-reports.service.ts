import axios from "axios";
import type { User } from "firebase/auth";
import type { DailyReport } from "../../shared/funtion/types";
import { activeDataVersion } from "../../shared/funtion/scopedStorage";
import { projectRemark } from "../../shared/funtion/projectRemark";

const API_URL = import.meta.env.VITE_API_URL ?? "";

type StoredBudgetReport = DailyReport & { schoolName: string; updatedAt: string; version?: string };
const deletedDates = new Map<string, Set<string>>();
export const deletedBudgetReportDates=(user:User,viewAsUid?:string)=>deletedDates.get(scope(user,viewAsUid))??new Set<string>();
const knownVersions = new Map<string, Map<string, string>>();
const scope = (user: User, viewAsUid?: string) => `${user.uid}:${viewAsUid || "self"}`;

async function headers(user: User) {
  return { Authorization: `Bearer ${await user.getIdToken()}` };
}

const budgetUrl = (viewAsUid?: string) => `${API_URL}/api/v1/schools/finance/budget-reports${viewAsUid ? `?viewAsUid=${encodeURIComponent(viewAsUid)}` : ""}`;

export async function loadBudgetReports(user: User, viewAsUid?: string, fresh = false): Promise<DailyReport[]> {
  const response = await axios.get<StoredBudgetReport[]>(budgetUrl(viewAsUid), { headers: await headers(user), thaiTeacherFresh: fresh });
  try { const data=JSON.parse(response.headers["x-deleted-report-dates"]||"[]");deletedDates.set(scope(user,viewAsUid),new Set(Array.isArray(data)?data.filter((date):date is string=>typeof date==="string"):[])); } catch { deletedDates.set(scope(user,viewAsUid),new Set()); }
  knownVersions.set(scope(user, viewAsUid), new Map(response.data.map(report => [report.date, report.version || ""])));
  return response.data.map(({ date, rows }) => ({ date, rows: rows.map(row => ({ ...row, note: projectRemark(row.note || "") })) }));
}

export async function saveBudgetReports(user: User, reports: DailyReport[], viewAsUid?: string): Promise<void> {
  const versions = knownVersions.get(scope(user, viewAsUid)) || new Map<string, string>();
  for (let offset = 0; offset < reports.length; offset += 50) {
    const chunk = reports.slice(offset, offset + 50).map(report => ({
      date: report.date,
      ...(report.structureOnly?{structureOnly:true}:{}),
      rows: report.rows.map(({ id, name, cash, bank, government, note, level, group }) => ({ id, name, cash, bank, government, note, level, group })),
      ...(versions.has(report.date) ? { expectedVersion: versions.get(report.date) } : {}),
    }));
    const response = await axios.put<{ versions: Record<string, string>; reports?: DailyReport[] }>(budgetUrl(viewAsUid), { reports: chunk }, { headers: { ...await headers(user), "X-Data-Version": String(activeDataVersion()) } });
    for (const saved of response.data.reports || []) {
      const original = reports.find(report => report.date === saved.date);
      if (original) original.rows.forEach((row, index) => { row.lastActivity = saved.rows[index]?.lastActivity; });
    }
    for (const [date, version] of Object.entries(response.data.versions)) versions.set(date, version);
  }
  knownVersions.set(scope(user, viewAsUid), versions);
}

export async function deleteBudgetReport(user:User,date:string,viewAsUid?:string):Promise<void>{
 const version=knownVersions.get(scope(user,viewAsUid))?.get(date);
 if(!version)throw new Error("report_version_missing");
 const params=new URLSearchParams({date});if(viewAsUid)params.set("viewAsUid",viewAsUid);
 await axios.delete(`${API_URL}/api/v1/schools/finance/budget-reports?${params}`,{headers:{...await headers(user),"If-Match":version,"X-Data-Version":String(activeDataVersion())}});
 knownVersions.get(scope(user,viewAsUid))?.delete(date);
 const dates=deletedDates.get(scope(user,viewAsUid))??new Set<string>();dates.add(date);deletedDates.set(scope(user,viewAsUid),dates);
}
