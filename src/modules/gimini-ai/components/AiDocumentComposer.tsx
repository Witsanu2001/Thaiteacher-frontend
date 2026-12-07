import {DocumentSkeleton} from "../../../shared/components/LoadingSkeleton";
import {LoadingSkeleton as Loader2} from "../../../shared/components/LoadingSkeleton";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FileText,  Paperclip, Sparkles, X } from "lucide-react";
import { useFinanceReadOnly } from "../../../shared/FinanceAccess";
import { toast } from "../../../shared/funtion/toastStore";
import {
  aiDocumentName,
  validateAiDocument,
  type AiDocument,
} from "../const/aiDocument";
import { generateAiDocument } from "../const/generateAiDocument";
import type {AiWordEditorHandle} from "./AiWordEditor";
const AiWordEditor = lazy(() => import("./AiWordEditor"));

const WordPreviewModal = lazy(
  () => import("../../report-form/components/WordPreviewModal"),
);
const field =
  "w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 outline-none focus:border-blue-500 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100";
const button =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-40 dark:border-slate-600";
function loadDraft(key?: string): AiDocument | null {
  if (!key) return null;
  try {
    const value = localStorage.getItem(`thaiteacher-ai-document:${key}`);
    return value ? validateAiDocument(JSON.parse(value)) : null;
  } catch {
    return null;
  }
}
export default function AiDocumentComposer({
  endpoint,
  getAccessToken,
  viewAsUid,
  storageKey,
  aiEnabled,
  onClose,
}: {
  endpoint: string;
  getAccessToken?: () => Promise<string | null>;
  viewAsUid?: string;
  storageKey?: string;
  aiEnabled: boolean;
  onClose: () => void;
}) {
  const readOnly = useFinanceReadOnly();
  const cacheKey = storageKey
    ? `${storageKey}:${viewAsUid || "self"}`
    : undefined;
  const [doc, setDoc] = useState<AiDocument | null>(() => loadDraft(cacheKey));
  const wordEditor = useRef<AiWordEditorHandle>(null);
  const [editorReady, setEditorReady] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [instructionsOpen, setInstructionsOpen] = useState(!doc);
  const [kind, setKind] = useState("บันทึกข้อความ");
  const [prompt, setPrompt] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewBytes, setPreviewBytes] = useState<Uint8Array>();
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const controller = useRef<AbortController | null>(null);
  const alive = useRef(true);
  const running = useRef(false);
  const storageWarned = useRef(false);
  const disabled = readOnly || !aiEnabled;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      controller.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (previewBytes) dialog.current?.close();
    else dialog.current?.showModal();
  }, [previewBytes]);
  useEffect(() => {
    if (!doc || !cacheKey || readOnly) return;
    try {
      localStorage.setItem(
        `thaiteacher-ai-document:${cacheKey}`,
        JSON.stringify(doc),
      );
    } catch {
      if (!storageWarned.current) {
        storageWarned.current = true;
        toast.error(
          "เก็บร่างในเครื่องไม่สำเร็จ กรุณาดาวน์โหลด Word เพื่อเก็บงาน",
        );
      }
    }
  }, [doc, cacheKey, readOnly]);
  const generate = async () => {
    if (disabled || running.current || !prompt.trim()) return;
    if (
      doc &&
      !window.confirm(
        "การร่างใหม่จะแทนที่ข้อความปัจจุบัน ต้องการร่างใหม่หรือไม่?",
      )
    )
      return;
    running.current = true;
    setBusy(true);
    setError("");
    const abort = new AbortController();
    controller.current = abort;
    const timer = window.setTimeout(() => abort.abort(), 65000);
    try {
      if (doc && editorReady) await wordEditor.current?.save(true);
      const next = await generateAiDocument({
        endpoint,
        getAccessToken,
        viewAsUid,
        prompt: prompt.trim(),
        kind,
        file,
        signal: abort.signal,
      });
      if (alive.current && !abort.signal.aborted) {
        setEditorReady(false);
        setGeneration(value => value + 1);
        setDoc(next);
        setInstructionsOpen(false);
      }
    } catch (reason) {
      if (alive.current)
        setError(
          abort.signal.aborted
            ? "การร่างใช้เวลานานเกินไป กรุณาลองใหม่"
            : reason instanceof Error
              ? reason.message
              : "ร่างเอกสารไม่สำเร็จ",
        );
    } finally {
      clearTimeout(timer);
      running.current = false;
      if (alive.current) setBusy(false);
    }
  };
  const preview = async () => {
    if (!doc || busy || !editorReady) return;
    setBusy(true);
    setError("");
    try {
      const buffer = await wordEditor.current?.save();
      if (!buffer) throw new Error("เอกสาร Word ยังไม่พร้อม");
      if (alive.current) setPreviewBytes(new Uint8Array(buffer));
    } catch (reason) {
      if (alive.current)
        setError(
          reason instanceof Error ? reason.message : "สร้างเอกสารไม่สำเร็จ",
        );
    } finally {
      if (alive.current) setBusy(false);
    }
  };
  const close = async () => {
    controller.current?.abort();
    if (doc && editorReady) {
      try { await wordEditor.current?.save(true); }
      catch { if (!window.confirm("เก็บร่าง Word ในเครื่องไม่สำเร็จ ต้องการปิดโดยไม่เก็บการแก้ไขล่าสุดหรือไม่?")) return; }
    }
    onClose();
  };
  return (
    <>
      {createPortal(
        <dialog
          ref={dialog}
          aria-labelledby="ai-document-title"
          onCancel={(event) => {
            event.preventDefault();
            void close();
          }}
          className="fixed inset-0 m-auto max-h-[94dvh] w-[min(96vw,1400px)] overflow-hidden rounded-2xl bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/60 dark:bg-slate-900 dark:text-slate-100"
        >
          <div className="flex max-h-[94dvh] flex-col">
            <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 dark:border-slate-700">
              <div>
                <h2
                  id="ai-document-title"
                  className="flex items-center gap-2 font-bold"
                >
                  <Sparkles size={20} />
                  ร่างเอกสารด้วย Gemini
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  ตรวจแก้ข้อความก่อนใช้งาน ·{" "}
                  {cacheKey
                    ? "เก็บร่างอัตโนมัติเฉพาะในเครื่อง"
                    : "ดาวน์โหลดเพื่อเก็บร่างเอกสาร"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!doc || busy || !editorReady}
                  onClick={() => void preview()}
                  className={`${button} bg-blue-700 text-white`}
                >
                  <FileText size={16} />
                  Preview / PDF / Word
                </button>
                <button
                  type="button"
                  aria-label="ปิดหน้าร่างเอกสาร"
                  onClick={() => void close()}
                  className="rounded-lg p-2"
                >
                  <X size={20} />
                </button>
              </div>
            </header>
            <div className="min-h-0 overflow-y-auto p-4 sm:p-6">
              <details open={instructionsOpen} onToggle={event => setInstructionsOpen(event.currentTarget.open)}>
              <summary className="mb-3 cursor-pointer text-sm font-semibold text-slate-600 dark:text-slate-300">{doc ? "แก้คำสั่ง / ให้ Gemini ร่างใหม่" : "ระบุเอกสารที่ต้องการให้ Gemini ร่าง"}</summary>
              <div className="grid gap-4 md:grid-cols-[200px_1fr]">
                <label className="text-sm font-medium">
                  ประเภทเอกสาร
                  <select
                    value={kind}
                    onChange={(event) => setKind(event.target.value)}
                    disabled={disabled || busy}
                    className={`${field} mt-2`}
                  >
                    {[
                      "บันทึกข้อความ",
                      "หนังสือราชการ",
                      "รายงานสรุป",
                      "โครงการและกิจกรรม",
                      "เอกสารทั่วไป",
                    ].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-medium">
                  ต้องการให้ช่วยร่างอะไร
                  <textarea
                    value={prompt}
                    onChange={(event) => setPrompt(event.target.value)}
                    disabled={disabled || busy}
                    maxLength={3500}
                    rows={4}
                    className={`${field} mt-2`}
                    placeholder="เช่น ขออนุมัติจัดซื้อวัสดุสำนักงาน ระบุชื่อโรงเรียน ผู้รับ เรื่อง วัตถุประสงค์ จำนวนเงิน และรายละเอียดที่ต้องการ"
                  />
                </label>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <label className={`${button} cursor-pointer`}>
                  <Paperclip size={16} />
                  {file ? file.name : "แนบข้อมูลอ้างอิง"}
                  <input
                    type="file"
                    className="hidden"
                    disabled={disabled || busy}
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.xlsx,.xls"
                    onChange={(event) => {
                      const selected = event.target.files?.[0] || null;
                      if (selected && selected.size > 8 * 1024 * 1024) {
                        setError("ไฟล์แนบต้องไม่เกิน 8 MB");
                        event.target.value = "";
                        return;
                      }
                      setFile(selected);
                      setError("");
                    }}
                  />
                </label>
                {file && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setFile(null)}
                    className="text-sm underline"
                  >
                    เอาไฟล์แนบออก
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void generate()}
                  disabled={disabled || busy || !prompt.trim()}
                  className={`${button} bg-violet-700 text-white`}
                >
                  {busy ? (
                    <Loader2 size={16} className="animate-pulse" />
                  ) : (
                    <Sparkles size={16} />
                  )}{" "}
                  {busy
                    ? "กำลังเตรียมเอกสาร…"
                    : doc
                      ? "ให้ Gemini ร่างใหม่"
                      : "ให้ Gemini ร่างเอกสาร"}
                </button>
              </div>
              </details>
              {error && (
                <p
                  role="alert"
                  className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200"
                >
                  {error}
                </p>
              )}
              {doc ? (
                <section className="mt-6 space-y-3 border-t border-slate-200 pt-5 dark:border-slate-700">
                  <p className="text-sm text-slate-500">แก้ข้อความ จัดย่อหน้า และตารางบนเอกสารได้เลย ตรวจชื่อ วันที่ ตัวเลข และช่อง [ระบุ...] ก่อนส่งออก</p>
                  <Suspense fallback={<DocumentSkeleton label="กำลังเปิดตัวแก้ไข Word…"/>}>
                    <AiWordEditor key={generation} ref={wordEditor} source={doc} storageKey={cacheKey} restoreDraft={generation === 0} readOnly={disabled} locked={busy} onReadyChange={setEditorReady}/>
                  </Suspense>
                </section>
              ) : (
                <p className="mt-6 rounded-xl bg-slate-50 p-6 text-sm text-slate-500 dark:bg-slate-800">
                  ระบุเอกสารที่ต้องการ แล้วกดให้ Gemini ร่าง
                  เมื่อได้ร่างแล้วสามารถแก้ข้อความและส่งออก PDF หรือ Word ได้
                </p>
              )}
            </div>
          </div>
        </dialog>,
        document.body,
      )}
      {previewBytes && doc && (
        <Suspense
          fallback={
            <p
              role="status"
              className="fixed inset-0 z-[160] grid place-items-center bg-slate-950/60 text-white"
            >
              กำลังสร้างตัวอย่างเอกสาร…
            </p>
          }
        >
          <WordPreviewModal
            bytes={previewBytes}
            name={aiDocumentName(doc.title)}
            readOnly={disabled}
            sourceNote="ร่างจาก Gemini · PDF และ Word ใช้เนื้อหาฉบับเดียวกัน"
            onClose={() => setPreviewBytes(undefined)}
          />
        </Suspense>
      )}
    </>
  );
}
