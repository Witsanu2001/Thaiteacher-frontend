import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { User } from "firebase/auth";
import { FileSpreadsheet, FileText, X } from "lucide-react";
import { activeDataVersion } from "../../../shared/funtion/scopedStorage";
import type { DocxDraft } from "../const/docxDraft";
import { latestWordDraft } from "../const/latestWordDraft";

const WordPreviewModal = lazy(() => import("../components/WordPreviewModal"));

export default function ReportPreviewChoice({
  school,
  user,
  demo,
  viewAsUid,
  readOnly,
  onLayout,
  onClose,
}: {
  school: string;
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
    dialog.current?.showModal();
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
      dialog.current?.close();
      setSourceNote(
        `${selected?.source === "local" ? "ร่างล่าสุดในเครื่อง" : "ฉบับที่บันทึกลงระบบ"} · ${new Date(draft.savedAt).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" })}${remoteFailed ? " · ตรวจฉบับในระบบไม่ได้ ใช้ร่างในเครื่อง" : selected?.source === "local" && user && !demo ? " · ยังไม่ได้บันทึกฉบับนี้ลงระบบ" : ""}`,
      );
      setWord(draft);
    } catch {
      if (alive.current)
        setError(
          "โหลดเอกสาร Word ไม่สำเร็จ กรุณาตรวจการเชื่อมต่อแล้วลองอีกครั้ง",
        );
    } finally {
      if (alive.current) setLoading(false);
    }
  };
  if (word)
    return (
      <Suspense
        fallback={
          <div
            role="status"
            className="fixed inset-0 z-[150] grid place-items-center bg-slate-950/60 text-white"
          >
            กำลังเปิดตัวอย่าง Word…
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
  const card =
    "flex min-h-28 items-start gap-3 rounded-xl border border-slate-300 p-4 text-left hover:border-blue-500 hover:bg-blue-50 disabled:opacity-50 dark:border-slate-600 dark:hover:bg-slate-800";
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
          เลือกรูปแบบ Preview
        </h2>
        <button
          type="button"
          aria-label="ปิดตัวเลือกรูปแบบ"
          onClick={onClose}
          className="rounded-lg p-2"
        >
          <X size={20} />
        </button>
      </header>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          className={card}
          disabled={loading}
          onClick={onLayout}
        >
          <FileSpreadsheet className="shrink-0 text-blue-500" />
          <span>
            <strong className="block">แบบฟอร์มสำเร็จรูป</strong>
            <span className="mt-1 block text-sm text-slate-500 dark:text-slate-400">
              แสดงรายงานตามวันที่เลือกและแบบฟอร์มที่ตั้งไว้
            </span>
          </span>
        </button>
        <button
          type="button"
          className={card}
          disabled={loading}
          onClick={() => void openWord()}
        >
          <FileText className="shrink-0 text-blue-500" />
          <span>
            <strong className="block">แบบฟอร์ม Word (.docx)</strong>
            <span className="mt-1 block text-sm text-slate-500 dark:text-slate-400">
              {loading
                ? "กำลังโหลดเอกสาร…"
                : "แสดงฉบับล่าสุดจากเครื่องหรือระบบ พร้อมตำแหน่งและรูปแบบที่จัดไว้"}
            </span>
          </span>
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </dialog>,
    document.body,
  );
}
