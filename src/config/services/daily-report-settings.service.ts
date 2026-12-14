import axios from "axios";
import type { User } from "firebase/auth";
import { activeDataVersion } from "../../shared/funtion/scopedStorage";

export type DailyReportMode = "manual" | "automatic";
export type DailyReportSettings = { mode: DailyReportMode; canManage: boolean; enabledFrom?: string; updatedAt?: string };
const base = `${import.meta.env.VITE_API_URL ?? ""}/api/v1/schools/finance/report-settings`;
const url = (uid?: string) => `${base}${uid ? `?viewAsUid=${encodeURIComponent(uid)}` : ""}`;
const pending = new Map<string, Promise<DailyReportSettings>>();

export function getDailyReportSettings(user: User, viewAsUid?: string): Promise<DailyReportSettings> {
  const key = `${user.uid}:${viewAsUid || "self"}:${activeDataVersion()}`;
  const existing = pending.get(key);
  if (existing) return existing;
  const request = (async () => {
    const { data } = await axios.get<DailyReportSettings>(url(viewAsUid), {
      headers: { Authorization: `Bearer ${await user.getIdToken()}` }, thaiTeacherFresh: true,
    });
    return data;
  })().finally(() => { pending.delete(key); });
  pending.set(key, request);
  return request;
}
export async function saveDailyReportSettings(user: User, mode: DailyReportMode, viewAsUid?: string) {
  const { data } = await axios.put<DailyReportSettings>(url(viewAsUid), { mode }, {
    headers: { Authorization: `Bearer ${await user.getIdToken()}`, "X-Data-Version": String(activeDataVersion()) },
  });
  window.dispatchEvent(new CustomEvent("daily-report-settings-changed", { detail: data }));
  window.dispatchEvent(new Event("finance-report-changed"));
  return data;
}
