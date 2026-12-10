import type {ReactNode} from "react";
import { ArrowDown } from "lucide-react";
import type { ProjectActivity } from "../const/projectModel";

const money = (amount: number) => new Intl.NumberFormat("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);

export default function ActivityBalanceCard({ activity, spentForSource, actions, children }: {
  actions?:ReactNode;
  children?:ReactNode;
  activity: ProjectActivity;
  spentForSource: (category: string) => number;
}) {
  return <section aria-label={`กิจกรรม ${activity.name}`} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
    <div className="flex flex-wrap items-center justify-between gap-3"><h5 className="min-w-0 break-words font-bold">{activity.name}</h5>{actions}</div>
    {activity.allocations.length ? <div className="mt-3 space-y-2">
      {activity.allocations.map((allocation) => {
        const spent = spentForSource(allocation.category);
        const remaining = allocation.budget - spent;
        const remainingColor = remaining <= 0 ? "text-red-600 dark:text-red-400" : spent === 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400";
        return <div key={allocation.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
          <div className="min-w-0"><p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{allocation.category || allocation.sourceLabel || "ยังไม่เลือกประเภทเงิน"}</p><p className="mt-1 text-xs text-slate-500">จ่ายแล้ว {money(spent)} บาท</p></div>
          <div className="min-w-36 text-left sm:text-right"><p className="text-xs text-slate-500 dark:text-slate-400">ยอดเดิม {money(allocation.budget)} บาท</p><div className={`mt-1 flex items-center gap-1 sm:justify-end ${remainingColor}`}><ArrowDown size={14}/><p className="font-bold tabular-nums">คงเหลือ {money(remaining)} บาท</p></div></div>
        </div>;
      })}
    </div> : <p className="mt-2 text-sm text-slate-500">ยังไม่กำหนดแหล่งเงิน</p>}
    {children}
  </section>;
}
