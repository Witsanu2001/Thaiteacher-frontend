import { Link } from "react-router-dom";
import type { BudgetActor, TransactionAttribution } from "../funtion/types";
import { budgetActivityTime } from "../../modules/schoolFinance/const/budgetHistory";

export default function TransactionAuthorLine({entry,viewAsUid}: {entry:TransactionAttribution;viewAsUid?:string}) {
  const author = (actor:BudgetActor) => {
    const name = actor.name || actor.email || "ไม่ทราบชื่อ";
    return actor.uid && !viewAsUid ? <Link to={`/finance/school-team#school-member-${encodeURIComponent(actor.uid)}`} className="text-blue-600 underline dark:text-blue-300">{name}</Link> : name;
  };
  if (!entry.createdBy && !entry.updatedBy) return null;
  return <div className="mt-2 space-y-1 text-xs text-slate-500 dark:text-slate-400">
    {entry.createdBy && <p>ผู้ทำรายการ: {author(entry.createdBy)}<span className="block">{budgetActivityTime(entry.createdAt)}</span></p>}
    {entry.updatedBy && (!entry.createdBy || entry.updatedAt !== entry.createdAt) && <p>แก้ไขล่าสุด: {author(entry.updatedBy)}<span className="block">{budgetActivityTime(entry.updatedAt)}</span></p>}
  </div>;
}
