import {FormSkeleton} from "../../shared/components/LoadingSkeleton";
import { useEffect, useState } from "react";
import axios from "axios";
import { useFinancePage } from "./const/financePageState";
import { useFinanceReadOnly } from "../../shared/FinanceAccess";
import { useFeedbackState } from "../../shared/funtion/useFeedbackState";
import { getDailyReportSettings, saveDailyReportSettings, type DailyReportMode, type DailyReportSettings } from "../../config/services/daily-report-settings.service";

export default function DailyReportSettingsPage() {
  const { user, viewAsUid, demo, school } = useFinancePage();
  const readOnly = useFinanceReadOnly();
  const [settings, setSettings] = useState<DailyReportSettings | null>(null);
  const [mode, setMode] = useState<DailyReportMode>("manual");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useFeedbackState("error");
  const [notice, setNotice] = useFeedbackState("success");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    if (!user || demo) return;
    setError("");
    void getDailyReportSettings(user, viewAsUid).then(value => {
      if (active) { setSettings(value); setMode(value.mode); }
    }).catch(() => { if (active) setError("โหลดการตั้งค่าไม่สำเร็จ กรุณาลองใหม่"); });
    return () => { active = false; };
  }, [user, viewAsUid, demo, retry, setError]);
  const disabled = !settings?.canManage || readOnly || busy || demo;
  async function save() {
    if (!user || disabled) return;
    setBusy(true); setError(""); setNotice("");
    try {
      setSettings(await saveDailyReportSettings(user, mode, viewAsUid));
      setNotice("บันทึกการตั้งค่าการเพิ่มวันแล้ว");
    } catch (err) {
      setError(axios.isAxiosError(err) && err.response?.data?.error === "school_owner_required"
        ? "บัญชีหลักของโรงเรียนเท่านั้นที่เปลี่ยนการตั้งค่านี้ได้" : "บันทึกการตั้งค่าไม่สำเร็จ กรุณาลองใหม่");
    } finally { setBusy(false); }
  }
  return <main className="app-page">
    <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
      <h2 className="text-xl font-bold">การเพิ่มวันรายงานเงินคงเหลือประจำวัน</h2>
      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{school} · ใช้การตั้งค่าเดียวกันทั้งโรงเรียน</p>
      {!settings && !error && <FormSkeleton label="กำลังโหลดการตั้งค่า…"/>}
      {error && <p role="alert" className="mt-4 text-red-600">{error} {!settings && <button type="button" onClick={() => setRetry(x => x + 1)} className="underline">ลองใหม่</button>}</p>}
      <fieldset disabled={disabled} className="mt-6 grid gap-3 disabled:opacity-60 sm:grid-cols-2">
        <legend className="sr-only">เลือกรูปแบบการเพิ่มวัน</legend>
        {([
          ["manual", "เพิ่มวันเอง", "กดเพิ่มวันใหม่เมื่อต้องการทำรายการ ระบบจะยกยอดจากวันก่อนหน้าให้"],
          ["automatic", "เพิ่มวันอัตโนมัติ", "ระบบสร้างรายงานของวันใหม่ทุกวันตามเวลาไทย แม้ไม่ได้เปิดเว็บ พร้อมยกยอดล่าสุดและล้างหมายเหตุเดิม"],
        ] as const).map(([value, title, description]) => <label key={value} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${mode === value ? "border-blue-500 bg-blue-50 dark:bg-blue-950/40" : "border-slate-200 dark:border-slate-700"}`}>
          <input type="radio" name="daily-report-mode" value={value} checked={mode === value} onChange={() => setMode(value)} className="mt-1 accent-blue-600" />
          <span><span className="block font-semibold">{title}</span><span className="mt-2 block text-sm text-slate-500 dark:text-slate-400">{description}</span></span>
        </label>)}
      </fieldset>
      <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">โหมดอัตโนมัติเริ่มจากวันที่เปิดใช้ ไม่สร้างวันเก่าย้อนหลังและไม่เขียนทับวันที่มีอยู่แล้ว ต้องมีรายงานเริ่มต้นอย่างน้อย 1 วัน และแพ็กเกจของบัญชีหลักยังใช้งานได้</p>
      {settings && !settings.canManage && <p className="mt-4 text-sm text-amber-600">ให้บัญชีหลักของโรงเรียนเปลี่ยนการตั้งค่านี้</p>}
      {readOnly && <p className="mt-4 text-sm text-amber-600">แพ็กเกจหมดอายุ ดูการตั้งค่าได้อย่างเดียว</p>}
      {notice && <p role="status" className="mt-4 text-sm text-emerald-600">{notice}</p>}
      <button type="button" onClick={() => void save()} disabled={disabled || (settings?.mode === mode && Boolean(settings.enabledFrom || (Date.parse(settings.updatedAt||'')>0)))} className="mt-6 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300 dark:disabled:bg-slate-700">{busy ? "กำลังบันทึก…" : "บันทึกการตั้งค่า"}</button>
    </section>
  </main>;
}
