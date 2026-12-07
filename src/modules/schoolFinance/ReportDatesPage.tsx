import { useState } from "react";
import axios from "axios";
import { CalendarDays, Trash2, X } from "lucide-react";
import { useFinancePage } from "./const/financePageState";
import { useFinanceReadOnly } from "../../shared/FinanceAccess";
import { thaiDate } from "../../shared/funtion/thaiDate";
import { money } from "../../shared/funtion/money";
import ModalPortal from "../../shared/components/ModalPortal";
import PageSkeleton from "../../shared/components/LoadingSkeleton";
import type { DailyReport } from "../../shared/funtion/types";

const total = (report: DailyReport) =>
  report.rows.reduce(
    (sum, row) => sum + (row.group ? 0 : row.cash + row.bank + row.government),
    0,
  );
function deleteError(reason: unknown) {
  const code = axios.isAxiosError(reason)
    ? reason.response?.data?.error
    : reason instanceof Error
      ? reason.message
      : "";
  if (code === "report_date_in_use")
    return "ลบวันที่นี้ไม่ได้ เพราะมีรายรับ–รายจ่าย สัญญายืมเงิน หรือค่าใช้จ่ายโครงการผูกอยู่ กรุณาจัดการรายการเหล่านั้นก่อน";
  if (
    code === "stale_budget_report" ||
    code === "report_version_missing" ||
    code === "report_not_found"
  )
    return "รายงานเปลี่ยนแปลงแล้ว กรุณาโหลดหน้าใหม่ก่อนลบ";
  if (code === "subscription_expired" || code === "read_only")
    return "บัญชีนี้ดูข้อมูลได้อย่างเดียว กรุณาตรวจแพ็กเกจและสิทธิ์ใช้งาน";
  if (code === "stale_school_session")
    return "ข้อมูลโรงเรียนเปลี่ยนแปลง กรุณาโหลดหน้าใหม่";
  return "ลบวันที่ไม่สำเร็จ กรุณาลองใหม่ ข้อมูลยังไม่ถูกนำออกจากหน้ารายการ";
}
export default function ReportDatesPage() {
  const {
    school,
    fiscalYear,
    yearReports,
    reportsLoading,
    onDeleteReport,
    onSelectReportDate,
  } = useFinancePage();
  const readOnly = useFinanceReadOnly();
  const [page, setPage] = useState(0);
  const [target, setTarget] = useState<DailyReport>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const reports = [...yearReports].sort((a, b) => b.date.localeCompare(a.date));
  const pages = Math.max(1, Math.ceil(reports.length / 10));
  const current = Math.min(page, pages - 1);
  async function remove() {
    if (!target || !onDeleteReport || busy || readOnly) return;
    setBusy(true);
    setError("");
    try {
      await onDeleteReport(target.date);
      setNotice(`ลบวันที่ ${thaiDate(target.date)} แล้ว`);
      setTarget(undefined);
    } catch (reason) {
      setError(deleteError(reason));
    } finally {
      setBusy(false);
    }
  }
  if (reportsLoading) return <PageSkeleton label="กำลังโหลดวันที่รายงาน…" />;
  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="flex items-center gap-2 text-xl font-bold">
          <CalendarDays size={24} />
          วันที่รายงาน
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          {school} · ปีงบประมาณ {fiscalYear} · {reports.length} วัน
        </p>
        <p className="mt-2 text-sm text-slate-500">
          เปิดรายงานหรือลบวันที่เพิ่มผิดได้
          วันที่มีรายการการเงินผูกอยู่จะลบไม่ได้
        </p>
      </section>
      {notice && (
        <p
          role="status"
          className="rounded-xl bg-emerald-50 p-3 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
        >
          {notice}
        </p>
      )}
      <section
        data-tour="report-dates-list"
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[580px] text-left text-sm tabular-nums">
            <thead className="bg-slate-50 text-slate-500 dark:bg-slate-800">
              <tr>
                <th className="p-4">วันที่รายงาน</th>
                <th className="p-4 text-right">ยอดคงเหลือ (บาท)</th>
                <th className="p-4 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {reports.slice(current * 10, current * 10 + 10).map((report) => (
                <tr key={report.date}>
                  <th scope="row" className="p-4 font-medium">
                    {thaiDate(report.date)}
                  </th>
                  <td className="p-4 text-right">{money(total(report))}</td>
                  <td className="p-4">
                    <div
                      data-tour="report-dates-actions"
                      className="flex justify-end gap-2"
                    >
                      <button
                        type="button"
                        disabled={!onSelectReportDate || busy}
                        onClick={() => onSelectReportDate?.(report.date)}
                        className="rounded-lg border border-blue-200 px-3 py-2 font-semibold text-blue-700 dark:border-blue-800 dark:text-blue-300"
                      >
                        เปิดรายงาน
                      </button>
                      <button
                        type="button"
                        aria-label={`ลบวันที่ ${thaiDate(report.date)}`}
                        disabled={readOnly || busy || !onDeleteReport}
                        onClick={() => {
                          setTarget(report);
                          setError("");
                          setNotice("");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-2 font-semibold text-rose-700 disabled:opacity-40 dark:border-rose-900 dark:text-rose-300"
                      >
                        <Trash2 size={16} />
                        ลบวันที่
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!reports.length && (
          <p className="p-8 text-center text-sm text-slate-500">
            ยังไม่มีรายงานในปีงบประมาณนี้
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-4 text-sm dark:border-slate-800">
          <span>
            หน้า {current + 1} / {pages} · แสดงครั้งละ 10 วัน
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={current === 0 || busy}
              onClick={() => setPage(current - 1)}
              className="rounded-lg border px-3 py-2 disabled:opacity-30"
            >
              ก่อนหน้า
            </button>
            <button
              type="button"
              disabled={current === pages - 1 || busy}
              onClick={() => setPage(current + 1)}
              className="rounded-lg border px-3 py-2 disabled:opacity-30"
            >
              ถัดไป
            </button>
          </div>
        </div>
      </section>
      {target && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-report-heading"
              className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 id="delete-report-heading" className="text-lg font-bold">
                  ลบวันที่รายงาน
                </h3>
                <button
                  type="button"
                  aria-label="ปิดการลบวันที่"
                  disabled={busy}
                  onClick={() => setTarget(undefined)}
                >
                  <X size={22} />
                </button>
              </div>
              <p className="mt-4 font-semibold">
                {thaiDate(target.date)} · {school}
              </p>
              <p className="mt-2 text-sm text-slate-500">
                ยอดคงเหลือ {money(total(target))} บาท
              </p>
              <p className="mt-4 text-sm">
                นำรายงานของวันนี้ออกจากรายการวันที่
                โดยไม่หักยอดหรือเปลี่ยนรายงานวันอื่น
                ระบบจะตรวจรายการที่ผูกอยู่และเก็บสำเนาก่อนลบ
              </p>
              <p className="mt-2 text-sm text-slate-500">
                วันที่ลบจะไม่ถูกเพิ่มกลับโดยระบบอัตโนมัติ
              </p>
              {error && (
                <p
                  role="alert"
                  className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                >
                  {error}
                </p>
              )}
              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setTarget(undefined)}
                  className="rounded-lg border px-4 py-2"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void remove()}
                  className="rounded-lg bg-rose-700 px-4 py-2 font-semibold text-white disabled:opacity-50"
                >
                  {busy ? "กำลังลบ…" : "ยืนยันลบวันที่"}
                </button>
              </div>
            </section>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
