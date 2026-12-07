import {useActorDisplayName} from "../../../shared/ActorDisplayNames";
import {ListSkeleton} from "../../../shared/components/LoadingSkeleton";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import type { User } from "firebase/auth";
import { X, History, ExternalLink } from "lucide-react";
import {
  loadBudgetHistory,
  type BudgetHistoryEvent,
} from "../../../config/services/budget-history.service";
import { money } from "../../../shared/funtion/money";
import { budgetActivityTime } from "../const/budgetHistory";

const kinds: Record<string, string> = {
  balance: "แก้ไขยอด / แบบรายงาน",
  cashbook: "รายรับ–รายจ่าย",
  loan_approval: "อนุมัติเงินยืม",
  loan_repayment: "รับคืนเงินยืม",
  project_expense: "ค่าใช้จ่ายโครงการ",
};
const fields = [
  { key: "cash", label: "เงินสด" },
  { key: "bank", label: "เงินฝากธนาคาร" },
  { key: "government", label: "เงินฝากส่วนราชการผู้เบิก" },
  { key: "note", label: "หมายเหตุ" },
  { key: "name", label: "ประเภทเงิน" },
] as const;

export default function BudgetHistoryModal({
  user,
  demo,
  viewAsUid,
  date,
  rowIndex,
  rowName,
  onClose,
}: {
  user?: User;
  demo?: boolean;
  viewAsUid?: string;
  date: string;
  rowIndex: number;
  rowName: string;
  onClose: () => void;
}) {
  const actorDisplayName=useActorDisplayName();
  const dialog = useRef<HTMLDialogElement>(null);
  const alive = useRef(true);
  const [events, setEvents] = useState<BudgetHistoryEvent[]>([]);
  const [next, setNext] = useState<string>();
  const [loading, setLoading] = useState(Boolean(user && !demo));
  const [error, setError] = useState("");
  useEffect(() => {
    alive.current = true;
    dialog.current?.showModal();
    let active = true;
    if (user && !demo) {
      void loadBudgetHistory(user, date, rowIndex, undefined, viewAsUid)
        .then((page) => {
          if (active) {
            setEvents(page.events);
            setNext(page.next);
          }
        })
        .catch((reason) => {
          if (active)
            setError(
              reason instanceof Error &&
                reason.message === "budget_history_backend_outdated"
                ? "หลังบ้านยังไม่รองรับประวัติ กรุณาอัปเดต school-service ก่อน"
                : "โหลดประวัติไม่สำเร็จ กรุณาปิดแล้วเปิดใหม่",
            );
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }
    return () => {
      active = false;
      alive.current = false;
    };
  }, [user, demo, date, rowIndex, viewAsUid]);
  const older = async () => {
    if (!user || !next || loading) return;
    setLoading(true);
    setError("");
    try {
      const page = await loadBudgetHistory(
        user,
        date,
        rowIndex,
        next,
        viewAsUid,
      );
      if (alive.current) {
        setEvents((current) => [
          ...current,
          ...page.events.filter(
            (event) => !current.some((item) => item.id === event.id),
          ),
        ]);
        setNext(page.next);
      }
    } catch {
      if (alive.current) setError("โหลดประวัติเพิ่มเติมไม่สำเร็จ ลองใหม่ได้");
    } finally {
      if (alive.current) setLoading(false);
    }
  };
  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby="budget-history-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[min(94vw,850px)] overflow-hidden rounded-2xl bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/60 dark:bg-slate-900 dark:text-slate-100"
    >
      <div className="flex max-h-[90dvh] flex-col">
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 p-5 dark:border-slate-700">
          <div>
            <h2
              id="budget-history-title"
              className="flex items-center gap-2 text-lg font-bold"
            >
              <History size={20} />
              ประวัติการทำรายการ
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {rowName} · รายงานวันที่ {date}
            </p>
          </div>
          <button
            type="button"
            aria-label="ปิดประวัติ"
            onClick={onClose}
            className="rounded-lg p-2"
          >
            <X size={20} />
          </button>
        </header>
        <div className="min-h-0 overflow-y-auto p-5">
          <p className="mb-4 text-xs text-slate-500">
            เวลาแสดงตามประเทศไทย ·
            รายการก่อนเริ่มเก็บประวัติอาจไม่มีชื่อผู้ทำรายการ
          </p>
          {events.map((event) => (
            <article
              key={event.id}
              className="mb-4 rounded-xl border border-slate-200 p-4 dark:border-slate-700"
            >
              <div className="flex flex-wrap justify-between gap-2">
                <div>
                  <strong>
                    {actorDisplayName(event.activity.actor)}
                  </strong>
                  <p className="text-xs text-slate-500">
                    {event.activity.actor.email}
                  </p>
                </div>
                <time
                  dateTime={event.activity.at}
                  className="text-sm text-slate-500"
                >
                  {budgetActivityTime(event.activity.at)}
                </time>
              </div>
              <p className="mt-2 text-sm font-medium text-blue-600 dark:text-blue-300">
                {kinds[event.activity.kind] || "แก้ไขรายงาน"}
              </p>
              <div className="mt-2 flex flex-wrap gap-4 text-sm">
                {event.activity.actor.uid && !viewAsUid && !demo && (
                  <Link
                    onClick={onClose}
                    to={`/finance/school-team#school-member-${encodeURIComponent(event.activity.actor.uid)}`}
                    className="inline-flex items-center gap-1 text-blue-600 underline dark:text-blue-300"
                  >
                    <ExternalLink size={14} />
                    ดูผู้ทำรายการในสมาชิกโรงเรียน
                  </Link>
                )}
                {event.activity.actor.email && (
                  <a
                    className="text-blue-600 underline dark:text-blue-300"
                    href={`mailto:${encodeURIComponent(event.activity.actor.email)}`}
                  >
                    ติดต่อทางอีเมล
                  </a>
                )}
              </div>
              {event.changes.map((change, index) => (
                <div key={index} className="mt-3 overflow-x-auto">
                  <p className="mb-2 text-sm">
                    {change.after?.name || change.before?.name}
                    {!change.before
                      ? " · สร้างรายการ"
                      : !change.after
                        ? " · ลบรายการ"
                        : ""}
                  </p>
                  <table className="w-full min-w-96 table-fixed text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-left dark:bg-slate-800">
                        <th className="p-2">รายการ</th>
                        <th className="p-2">ก่อน</th>
                        <th className="p-2">หลัง</th>
                        <th className="p-2">เพิ่ม / ลด</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fields
                        .filter(
                          (field) =>
                            !change.before ||
                            !change.after ||
                            (change.before[field.key] ?? "") !==
                              (change.after[field.key] ?? ""),
                        )
                        .map((field) => (
                          <tr
                            key={field.key}
                            className="border-b border-slate-100 align-top dark:border-slate-800"
                          >
                            <th className="p-2 text-left font-normal">
                              {field.label}
                            </th>
                            {[change.before, change.after].map((value, i) => (
                              <td
                                key={i}
                                className="whitespace-pre-wrap break-words p-2"
                              >
                                {!value
                                  ? "—"
                                  : field.key === "note" || field.key === "name"
                                    ? value[field.key] || "—"
                                    : money(value[field.key])}
                              </td>
                            ))}
                            <td className="p-2 font-semibold">
                              {field.key==="name"||field.key==="note"?"—":(()=>{
                                if(!change.before||!change.after)return "—";
                                const delta=Math.round((change.after[field.key]-change.before[field.key])*100)/100;
                                return <span className={delta>0?"text-emerald-700 dark:text-emerald-300":delta<0?"text-rose-700 dark:text-rose-300":"text-slate-500"}>{delta>0?"▲ เพิ่ม ":delta<0?"▼ ลด ":""}{money(Math.abs(delta))}</span>;
                              })()}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </article>
          ))}
          {!loading && !events.length && !error && (
            <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-800">
              {demo
                ? "โหมดตัวอย่างไม่มีประวัติธุรกรรมจริง"
                : next
                  ? "ยังไม่พบรายการในช่วงนี้ กดโหลดประวัติเก่าเพื่อดูเพิ่มเติม"
                  : "ยังไม่มีประวัติที่บันทึกสำหรับแถวนี้ ระบบจะเริ่มเก็บเมื่อมีการทำรายการใหม่"}
            </p>
          )}
          {error && (
            <p role="alert" className="mb-3 text-sm text-red-600">
              {error}
            </p>
          )}
          {loading && (
            <ListSkeleton label="กำลังโหลดประวัติ…"/>
          )}
          {next && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void older()}
              className="rounded-lg border border-blue-500 px-4 py-2 text-sm text-blue-600 disabled:opacity-40 dark:text-blue-300"
            >
              โหลดประวัติเก่า
            </button>
          )}
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
