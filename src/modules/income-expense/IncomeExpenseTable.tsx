import { FileText, Pencil, Trash2 } from "lucide-react";
import type { CashbookEntry } from "../../shared/funtion/types";
import { thaiDate } from "../../shared/funtion/thaiDate";
import { money } from "../../shared/funtion/money";
// import TransactionAuthorLine from "../../shared/components/TransactionAuthorLine";

const accountNames = {
  cash: "เงินสด",
  bank: "เงินฝากธนาคาร",
  government: "เงินฝากส่วนราชการผู้เบิก",
};

export default function IncomeExpenseTable({
  entries,
  balances,
  category,
  linkedEntry,
  readOnly,
  saving,
  // viewAsUid,
  onEdit,
  onRemove,
}: {
  entries: CashbookEntry[];
  balances: Map<string, number>;
  category: string;
  linkedEntry: string;
  readOnly: boolean;
  saving: boolean;
  viewAsUid?: string;
  onEdit: (entry: CashbookEntry) => void;
  onRemove: (entry: CashbookEntry) => void;
}) {
  const columns = [
    { key: "date", label: "วันที่", width: 7 },
    { key: "document", label: "เลขที่เอกสาร", width: 7 },
    { key: "fund", label: "ประเภทเงิน", width: 11 },
    { key: "description", label: "รายการ", width: 13 },
    // { key: "actor", label: "ผู้ทำรายการ", width: 10 },
    { key: "account", label: "ช่องทาง", width: 9 },
    { key: "income", label: "รับ (บาท)", width: 8 },
    { key: "expense", label: "จ่าย (บาท)", width: 8 },
    {
      key: "balance",
      label: category ? "คงเหลือ (บาท)" : "คงเหลือรวมหลังรายการ (บาท)",
      width: 9,
    },
    { key: "note", label: "หมายเหตุ", width: 18 },
    { key: "evidence", label: "ไฟล์", width: 4 },
    { key: "actions", label: "จัดการ", width: 6 },
  ];
  const totals = entries.reduce(
    (sum, entry) => ({ ...sum, [entry.kind]: sum[entry.kind] + entry.amount }),
    { income: 0, expense: 0 },
  );
  const cell = "px-3 py-4 align-top";
  const stickyCell =
    "bg-white group-hover:bg-blue-50 dark:bg-slate-900 dark:group-hover:bg-slate-800";
  return (
    <div
      className="overflow-x-auto overscroll-x-contain rounded-b-2xl"
      tabIndex={0}
      aria-label="เลื่อนตารางรายรับรายจ่ายแนวนอน"
    >
      <table
        className="w-full min-w-[1280px] table-fixed text-left text-sm"
        aria-label="รายการรับ–รายจ่าย"
      >
        <caption className="sr-only">
          รายการตามตัวกรองที่เลือก จำนวนเงินหน่วยบาท
        </caption>
        <colgroup>
          {columns.map((column) => (
            <col key={column.key} style={{ width: `${column.width}%` }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={`border-y border-slate-200 bg-slate-50 px-3 py-3 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 ${["income", "expense", "balance"].includes(column.key) ? "text-right" : ["evidence", "actions"].includes(column.key) ? "text-center" : ""} ${column.key === "date" ? "sticky left-0 z-10" : column.key === "actions" ? "sticky right-0 z-10 border-l" : ""}`}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {entries.map((entry) => {
            const source = entry.id.startsWith("loan:")
              ? "สัญญายืมเงิน"
              : entry.id.startsWith("pexp_")
                ? "โครงการ"
                : "";
            return (
              <tr
                key={entry.id}
                id={`cashbook-entry-${entry.id}`}
                className={`group hover:bg-blue-50 dark:hover:bg-slate-800 ${entry.id === linkedEntry ? "bg-blue-50 ring-2 ring-inset ring-blue-400 dark:bg-blue-950" : ""}`}
              >
                <td
                  className={`${cell} sticky left-0 z-[1] whitespace-nowrap font-medium ${stickyCell}`}
                >
                  {thaiDate(entry.date)}
                </td>
                <td
                  className={`${cell} break-words text-slate-500 dark:text-slate-400`}
                >
                  {entry.documentNo || "—"}
                </td>
                <td className={cell}>
                  <span className="inline-block rounded-lg bg-blue-50 px-2 py-1 text-xs leading-relaxed text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    {entry.category}
                  </span>
                </td>
                <td className={`${cell} break-words`}>
                  <p className="font-semibold leading-relaxed">
                    {entry.description}
                  </p>
                  {entry.party && (
                    <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {entry.kind === "income" ? "รับจาก" : "จ่ายให้"}{" "}
                      {entry.party}
                    </p>
                  )}
                </td>
                {/* <td className={`${cell} break-words [&>div]:mt-0`}>
                  {entry.createdBy || entry.updatedBy ? (
                    <TransactionAuthorLine
                      entry={entry}
                      viewAsUid={viewAsUid}
                    />
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td> */}
                <td
                  className={`${cell} text-xs leading-relaxed text-slate-500 dark:text-slate-400`}
                >
                  {accountNames[entry.account]}
                </td>
                <td
                  className={`${cell} whitespace-nowrap text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-400`}
                >
                  {entry.kind === "income" ? (
                    money(entry.amount)
                  ) : (
                    <span className="font-normal text-slate-300 dark:text-slate-600">
                      —
                    </span>
                  )}
                </td>
                <td
                  className={`${cell} whitespace-nowrap text-right font-semibold tabular-nums text-rose-600 dark:text-rose-400`}
                >
                  {entry.kind === "expense" ? (
                    money(entry.amount)
                  ) : (
                    <span className="font-normal text-slate-300 dark:text-slate-600">
                      —
                    </span>
                  )}
                </td>
                <td
                  className={`${cell} whitespace-nowrap bg-blue-50/40 text-right font-semibold tabular-nums text-blue-800 dark:bg-blue-950/20 dark:text-blue-200`}
                >
                  {money(balances.get(entry.id) ?? 0)}
                </td>
                <td
                  className={`${cell} break-words text-xs leading-relaxed text-slate-500 dark:text-slate-400`}
                >
                  {entry.note || "—"}
                </td>
                <td className={`${cell} text-center`}>
                  {entry.attachment ? (
                    <a
                      href={entry.attachment.data}
                      download={entry.attachment.name}
                      title={entry.attachment.name}
                      aria-label={`ดาวน์โหลดหลักฐาน ${entry.attachment.name}`}
                      className="inline-flex size-8 items-center justify-center rounded-lg text-blue-700 hover:bg-blue-100 dark:text-blue-300 dark:hover:bg-slate-700"
                    >
                      <FileText size={17} />
                    </a>
                  ) : (
                    <span className="text-slate-300 dark:text-slate-600">
                      —
                    </span>
                  )}
                </td>
                <td
                  className={`${cell} sticky right-0 z-[1] border-l border-slate-100 text-center dark:border-slate-800 ${stickyCell}`}
                >
                  {source ? (
                    <span className="text-xs text-slate-400">{source}</span>
                  ) : (
                    <div className="flex justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEdit(entry)}
                        aria-label="แก้ไขรายการ"
                        title={readOnly ? "แพ็กเกจหมดอายุ" : "แก้ไขรายการ"}
                        disabled={readOnly || saving}
                        className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-blue-700 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-30 dark:text-blue-300 dark:hover:bg-slate-700"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemove(entry)}
                        aria-label="ลบรายการ"
                        title={readOnly ? "แพ็กเกจหมดอายุ" : "ลบรายการ"}
                        disabled={readOnly || saving}
                        className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-30 dark:text-rose-400 dark:hover:bg-slate-700"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
        {entries.length > 0 && (
          <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-semibold dark:border-slate-700 dark:bg-slate-800">
            <tr>
              <td colSpan={5} className="px-3 py-4 text-sm">
                รวม {entries.length} รายการที่แสดง
              </td>
              <td className="px-3 py-4 text-right tabular-nums text-emerald-700 dark:text-emerald-400">
                {money(totals.income)}
              </td>
              <td className="px-3 py-4 text-right tabular-nums text-rose-600 dark:text-rose-400">
                {money(totals.expense)}
              </td>
              <td colSpan={4} />
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
