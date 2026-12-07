import {DocumentSkeleton} from "../../../shared/components/LoadingSkeleton";
import {loadReportPreviewFormat} from "../../../shared/funtion/reportPreviewPreference";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { User } from "firebase/auth";
import { X } from "lucide-react";
import { activeDataVersion } from "../../../shared/funtion/scopedStorage";
import type { DocxDraft } from "../const/docxDraft";
import { latestWordDraft } from "../const/latestWordDraft";
import type { BalanceRow } from "../../../shared/funtion/types";

const WordPreviewModal = lazy(() => import("../components/WordPreviewModal"));

export default function ReportPreviewChoice({
  school,
  date,
  rows,
  user,
  demo,
  viewAsUid,
  readOnly,
  onLayout,
  onClose,
}: {
  school: string;
  date: string;
  rows: BalanceRow[];
  user?: User;
  demo?: boolean;
  viewAsUid?: string;
  readOnly: boolean;
  onLayout: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const alive = useRef(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [word, setWord] = useState<DocxDraft>();
  const [sourceNote, setSourceNote] = useState("");
  useEffect(() => {
    alive.current = true;

    return () => {
      alive.current = false;
    };
  }, []);
  const openWord = async () => {
    setLoading(true);
    setError("");
    try {
      const { readDocxDraft } = await import("../const/docxDraft");
      const uid = user?.uid || "demo";
      const version = activeDataVersion();
      const localResult = await Promise.allSettled([
        readDocxDraft(`${uid}:${viewAsUid || "self"}:${version}:${school}`),
        !viewAsUid
          ? readDocxDraft(`${uid}:${version}:${school}`)
          : Promise.resolve(undefined),
      ]);
      const locals = localResult.flatMap((result) =>
        result.status === "fulfilled" && result.value ? [result.value] : [],
      );
      const local = locals.sort((a, b) => b.savedAt - a.savedAt)[0];
      let remote: DocxDraft | undefined;
      let remoteFailed = false;
      if (user && !demo) {
        try {
          const { readWordDocument } =
            await import("../../../config/services/word-document.service");
          remote = await readWordDocument(user, school, viewAsUid);
        } catch {
          remoteFailed = true;
        }
      }
      const selected = latestWordDraft(local, remote);
      if (remoteFailed && !selected) throw new Error("remote_unavailable");
      const draft = selected?.draft;
      if (!alive.current) return;
      if (!draft) {
        setError(
          "ยังไม่มีเอกสาร Word ที่บันทึกไว้ กรุณาไปหน้า จัดแบบฟอร์มรายงาน → แบบฟอร์ม Word (.docx) แล้วบันทึกลงระบบก่อน",
        );
        return;
      }
      const { refreshReportWord } = await import("../const/refreshReportWord");
      const previewBytes = await refreshReportWord(draft.bytes, date, rows);
      if (!alive.current) return;
      dialog.current?.close();
      setSourceNote(
        `ข้อมูลรายงาน ${date} · รูปแบบจาก${selected?.source === "local" ? "ร่างล่าสุดในเครื่อง" : "ฉบับที่บันทึกลงระบบ"} · ${new Date(draft.savedAt).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" })}${remoteFailed ? " · ตรวจฉบับในระบบไม่ได้ ใช้ร่างในเครื่อง" : selected?.source === "local" && user && !demo ? " · ยังไม่ได้บันทึกฉบับนี้ลงระบบ" : ""}`,
      );
      setWord({ ...draft, name: `รายงานเงินคงเหลือ_${date}.docx`, bytes: new Uint8Array(previewBytes).buffer });
    } catch {
      if (alive.current)
        setError(
          "เตรียม Word ตามวันที่เลือกไม่สำเร็จ กรุณาตรวจว่าเอกสารต้นแบบมีตารางรายงานและวันที่ หรือเลือกแบบฟอร์มสำเร็จรูป",
        );
    } finally {
      if (alive.current) setLoading(false);
    }
  };
  useEffect(()=>{
    if(loadReportPreviewFormat(school)==="word")void openWord();
    else onLayout();
    // Choose once when the preview opens; background report updates must not reopen it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);
  useEffect(()=>{if(error)dialog.current?.showModal();},[error]);
  if (word)
    return (
      <Suspense
        fallback={
          <div
            role="status"
            className="fixed inset-0 z-[150] grid place-items-center bg-slate-950/60 text-white"
          >
            <DocumentSkeleton label="กำลังเปิดตัวอย่าง Word"/>
          </div>
        }
      >
        <WordPreviewModal
          bytes={new Uint8Array(word.bytes)}
          name={word.name}
          sourceNote={sourceNote}
          readOnly={readOnly}
          onClose={onClose}
        />
      </Suspense>
    );
  if(!error)return createPortal(<div role="status" className="fixed inset-0 z-[150] grid place-items-center bg-slate-950/60 text-white"><DocumentSkeleton label="กำลังเตรียมตัวอย่างรายงาน"/></div>,document.body);
  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby="report-preview-choice-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-auto w-[min(92vw,560px)] rounded-2xl bg-white p-5 text-slate-900 shadow-xl backdrop:bg-black/50 dark:bg-slate-900 dark:text-slate-100"
    >
      <header className="flex items-center justify-between gap-3">
        <h2 id="report-preview-choice-title" className="text-lg font-bold">
          เปิดตัวอย่างรายงานไม่สำเร็จ
        </h2>
        <button
          type="button"
          aria-label="ปิด"
          onClick={onClose}
          className="rounded-lg p-2"
        >
          <X size={20} />
        </button>
      </header>
      {loading && <DocumentSkeleton label="กำลังเตรียมเอกสาร…"/>}
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </dialog>,
    document.body,
  );
}
