import {useExportQuota} from "../../shared/components/ExportQuota";
import {ListSkeleton} from "../../shared/components/LoadingSkeleton";
import {listExportHistory,getExportHistory,deleteExportHistory,importLocalExportHistory,type ExportHistorySummary,type ExportHistoryPage} from "../../config/services/export-history.service";
import { useFinanceReadOnly } from "../../shared/FinanceAccess";
import { lazy, Suspense, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { createPortal } from "react-dom";
import {
  FileDown,
  FileSpreadsheet,
  FileText,
  History,
  Printer,
  Trash2,
} from "lucide-react";
import DailyReportExport from "./components/DailyReportExport";
import FinanceBackupPanel from "./components/FinanceBackupPanel";
import type { DailyReport } from "../../shared/funtion/types";
import {
  loadReportExports,
  removeReportExport,
  type ReportExportRecord,
} from "../../shared/funtion/reportExportArchive";
import {toast} from "../../shared/funtion/toastStore";
import type {DocxDraft} from "../report-form/const/docxDraft";
const WordPreview=lazy(()=>import("../report-form/components/WordPreviewModal"));
import { thaiDate } from "../../shared/funtion/thaiDate";

const formatStyle = {
  Excel: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  PDF: "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  Word: "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
  Print: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
} as const;

function ExportFormatIcon({ format }: { format: ReportExportRecord["format"] }) {
  return (
    <span aria-label={format === "Print" ? "พิมพ์" : format} className={`relative grid size-12 shrink-0 place-items-center rounded-xl ${formatStyle[format]}`}>
      {format === "Excel" ? <FileSpreadsheet size={25} strokeWidth={1.8} />
        : format === "Print" ? <Printer size={25} strokeWidth={1.8} />
          : <FileText size={25} strokeWidth={1.8} />}
      {format !== "Print" && <span className="absolute -bottom-1 -right-1 rounded bg-current px-1 py-px text-[8px] font-black leading-none shadow-sm"><span className={format === "Excel" ? "text-white dark:text-emerald-950" : format === "PDF" ? "text-white dark:text-rose-950" : "text-white dark:text-blue-950"}>{format === "Excel" ? "XLS" : format === "Word" ? "DOC" : "PDF"}</span></span>}
    </span>
  );
}

export default function ExportArchivePage({
  school,
  reports,
  user,
  viewAsUid,
  demo,
  onPreviewCurrent,
}: {
  school: string;
  reports: DailyReport[];
  user?: User;
  viewAsUid?: string;
  demo: boolean;
  onPreviewCurrent?: () => void;
}) {
  const quota=useExportQuota();
  const readOnly = useFinanceReadOnly();
  const [items,setItems]=useState<ExportHistorySummary[]>([]);
  const [selected,setSelected]=useState<ReportExportRecord|null>(null);
  const [archivedWord,setArchivedWord]=useState<DocxDraft>();
  const [opening,setOpening]=useState("");
  const [page,setPage]=useState(1);
  const [pages,setPages]=useState<ExportHistoryPage[]>([]);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  const [revision,setRevision]=useState(0);
  const local=demo;
  useEffect(()=>{
    const refresh=()=>setRevision(value=>value+1);
    window.addEventListener(local?"school-report-exported":"export-history-synced",refresh);
    return()=>window.removeEventListener(local?"school-report-exported":"export-history-synced",refresh);
  },[local]);
  useEffect(()=>{
    let cancelled=false;
    setPage(1);setPages([]);setItems([]);setError("");setLoading(true);
    void(async()=>{
      try{
        if(local){if(!cancelled)setItems(loadReportExports(school));return;}
        if(!user)throw new Error("กรุณาเข้าสู่ระบบเพื่อดูประวัติ");
        if(!readOnly)try{await importLocalExportHistory(user,school,loadReportExports(school),viewAsUid);}catch{if(!cancelled)toast.error("ส่งประวัติในเครื่องไม่สำเร็จ กำลังแสดงประวัติที่บันทึกบนระบบ");}
        const result=await listExportHistory(user,school,"",viewAsUid);
        if(!cancelled){setPages([result]);setItems(result.items);}
      }catch{if(!cancelled)setError("โหลดประวัติไม่สำเร็จ กรุณาลองใหม่");}
      finally{if(!cancelled)setLoading(false);}
    })();
    return()=>{cancelled=true;};
  },[school,user,viewAsUid,local,readOnly,revision]);
  const totalPages=Math.max(1,Math.ceil(items.length/10));
  const currentPage=local?Math.min(page,totalPages):page;
  const visibleItems=local?items.slice((currentPage-1)*10,currentPage*10):items;
  const hasMore=local?currentPage<totalPages:!!pages[page-1]?.hasMore;
  const navigate=async(target:number)=>{
    if(loading||target<1)return;
    if(local){setPage(target);return;}
    const cached=pages[target-1];
    if(cached){setItems(cached.items);setPage(target);return;}
    const cursor=pages[page-1]?.nextCursor;
    if(!user||!cursor)return;
    setLoading(true);setError("");
    try{const result=await listExportHistory(user,school,cursor,viewAsUid);setPages(previous=>[...previous,result]);setItems(result.items);setPage(target);}
    catch{toast.error("โหลดหน้าถัดไปไม่สำเร็จ กรุณาลองใหม่");}
    finally{setLoading(false);}
  };
  const open=async(summary:ExportHistorySummary)=>{
    setOpening(summary.id);
    try{
      const item=local?loadReportExports(school).find(item=>item.id===summary.id):user?await getExportHistory(user,school,summary.id,viewAsUid):undefined;
      if(!item)throw new Error("ไม่พบเอกสาร");
      if(item.kind!=="cashbook"){setSelected(item);return;}
      const {readCashbookExport}=await import("./const/cashbookExportArchive");
      setArchivedWord(await readCashbookExport(item,user,viewAsUid));
    }catch(error){toast.error(error instanceof Error?error.message:"เปิดฉบับส่งออกไม่สำเร็จ");}
    finally{setOpening("");}
  };
  const remove=async(id:string)=>{
    if(readOnly||loading||!window.confirm("ลบประวัติรายการส่งออกนี้?"))return;
    setLoading(true);
    try{
      if(!local){if(!user)throw new Error();await deleteExportHistory(user,school,id,viewAsUid);}
      removeReportExport(school,id);
      setRevision(value=>value+1);
    }catch{toast.error("ลบประวัติไม่สำเร็จ กรุณาลองใหม่");}
    finally{setLoading(false);}
  };
  const created = (iso: string) =>
    new Intl.DateTimeFormat("th-TH", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Bangkok",
    }).format(new Date(iso));
  return (
    <div className="space-y-5">
      <FinanceBackupPanel school={school} reports={reports} user={user} viewAsUid={viewAsUid} demo={demo} />
      <div data-tour="export-current" className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">เอกสารที่เคยส่งออก</h2>
          <p className="mt-1 text-sm text-slate-500">
            เปิดดูข้อมูลและรูปแบบรายงาน ณ วันที่กดส่งออกได้อีกครั้ง
          </p>
        </div>
        {onPreviewCurrent && (
          <button
            onClick={onPreviewCurrent}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-semibold text-white"
          >
            <FileDown size={18} /> ส่งออกรายงานปัจจุบัน
          </button>
        )}
      </div>
      <section data-tour="export-history" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 border-b border-slate-200 p-5 dark:border-slate-800">
          <span className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
            <History size={20} />
          </span>
          <div>
            <h3 className="font-semibold">ประวัติการส่งออก</h3>
            <p className="text-xs text-slate-500">
              ครั้งละ 10 รายการ · {school}
            </p>
          </div>
        </div>
        {error ? <div role="alert" className="p-5 text-rose-600">{error} <button onClick={()=>setRevision(value=>value+1)}>ลองใหม่</button></div> : loading && !items.length ? <ListSkeleton label="กำลังโหลดประวัติการส่งออก"/> : items.length ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleItems.map((item) => (
              <article
                key={item.id}
                className="flex flex-wrap items-center gap-3 p-4 transition hover:bg-blue-50/30 dark:hover:bg-slate-800/50 sm:p-5"
              >
                <ExportFormatIcon format={item.format} />
                <div className="min-w-0 flex-1">
                  {demo&&item.id.startsWith("demo-export-")&&<span className="text-xs text-blue-600 dark:text-blue-300">ประวัติสมมติสำหรับทดลอง</span>}
                  <h4 className="font-semibold">
                    {item.kind==="cashbook"?(item.name||"เอกสารรายรับ–รายจ่าย"):`รายงานเงินคงเหลือประจำวัน · ${thaiDate(item.date)}`}
                  </h4>
                  {item.kind==="cashbook"&&<p className="mt-1 text-xs text-slate-500">{item.period}{item.localOnly?" · เก็บเฉพาะเครื่องที่ส่งออก":""}</p>}
                  <p className="mt-1 text-xs text-slate-500">
                    {item.format === "Print" ? "เปิดหน้าพิมพ์" : item.format === "PDF" ? "บันทึก PDF" : `ดาวน์โหลด ${item.format}`} {" "}
                    · {created(item.createdAt)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    disabled={!!opening} onClick={() => void open(item)}
                    className="rounded-lg border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-700 dark:border-blue-800 dark:text-blue-300"
                  >
                    {opening===item.id?"กำลังเปิด…":"เปิดตัวอย่าง"}
                  </button>
                  <button
                    title={readOnly ? "แพ็กเกจหมดอายุ กรุณาต่ออายุเพื่อใช้งาน" : undefined} disabled={readOnly||loading} onClick={() => void remove(item.id)}
                    aria-label="ลบประวัติ"
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="p-12 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
              <History size={25} />
            </span>
            <h4 className="mt-4 font-semibold">ยังไม่มีประวัติการส่งออก</h4>
            <p className="mt-1 text-sm text-slate-500">
              เมื่อกด Excel, PDF หรือ Word จากตัวอย่างรายงาน รายการจะปรากฏที่นี่
            </p>
          </div>
        )}
        {!!items.length&&<nav aria-label="แบ่งหน้าประวัติการส่งออก" className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-4 text-sm dark:border-slate-800">
          <p className="text-slate-500">แสดง {(currentPage-1)*10+1}–{(currentPage-1)*10+visibleItems.length} รายการ</p>
          <div className="flex items-center gap-3">
            <button type="button" disabled={loading||currentPage===1} onClick={()=>void navigate(currentPage-1)} className="rounded-lg border border-slate-300 px-3 py-2 disabled:opacity-40 dark:border-slate-700">ก่อนหน้า</button>
            <span>หน้า {currentPage}</span>
            <button type="button" disabled={loading||!hasMore} onClick={()=>void navigate(currentPage+1)} className="rounded-lg border border-slate-300 px-3 py-2 disabled:opacity-40 dark:border-slate-700">ถัดไป</button>
          </div>
        </nav>}
      </section>
      {archivedWord&&<Suspense fallback={<ListSkeleton label="กำลังเปิดฉบับส่งออก…"/>}><WordPreview quotaKinds={["cashbook"]} beforeExport={format=>quota.consume("cashbook",format)} bytes={new Uint8Array(archivedWord.bytes)} name={archivedWord.name} readOnly={readOnly} sourceNote="ฉบับที่เก็บไว้ ณ เวลาส่งออก" onClose={()=>setArchivedWord(undefined)}/></Suspense>}
      {selected &&
        createPortal(
          <DailyReportExport
            school={selected.school}
            date={selected.date}
            rows={selected.rows}
            archive={{ layout: selected.layout, config: selected.config }}
            onClose={() => {
              setSelected(null);
              setRevision(value=>value+1);
            }}
          />,
          document.body,
        )}
    </div>
  );
}
