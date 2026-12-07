import {DocumentSkeleton} from "../../../shared/components/LoadingSkeleton";
import { useBlocker } from "react-router-dom";
import {
  Component,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  DocxEditor,
  LocaleProvider,
  type DocxEditorRef,
} from "@docx-editor.dev/react";
import { customFonts } from "@docx-editor.dev/core/editor";
import "@docx-editor.dev/core/styles/editor.css";
import { Document, Packer, Paragraph } from "docx";
import {
  Download,
  FilePlus2,
  FolderOpen,
  Save,
  Maximize2,
  Minimize2,
} from "lucide-react";
import type { BalanceRow } from "../../../shared/funtion/types";
import { auth } from "../../../config/firebase";
import { useFinanceReadOnly } from "../../../shared/FinanceAccess";
import { activeDataVersion } from "../../../shared/funtion/scopedStorage";
import { toast } from "../../../shared/funtion/toastStore";
import { defaultExportConfig } from "../../../shared/funtion/exportFormConfig";
import type { ReportLayout } from "../../../shared/funtion/reportPageLayout";
import {
  DOCX_MIME,
  docxFileName,
  readDocxDraft,
  writeDocxDraft,
} from "../const/docxDraft";

import WordRibbon from "../components/WordRibbon";
import type { User } from "firebase/auth";
import axios from "axios";
import {
  readWordDocument,
  writeWordDocument,
  type RemoteWordDraft,
} from "../../../config/services/word-document.service";
import WordPreviewModal from "../components/WordPreviewModal";
import { wordLocale } from "../const/wordLocale";
import { wordSaveError } from "../const/wordSaveError";

const fonts = customFonts({
  sources: [
    {
      family: "TH Sarabun PSK",
      url: "/fonts/THSarabun.ttf",
      weight: 400,
      style: "normal",
    },
    {
      family: "TH Sarabun PSK",
      url: "/fonts/THSarabun%20Bold.ttf",
      weight: 700,
      style: "normal",
    },
  ],
});
async function blankWordDocument() {
  const document = new Document({
    styles: {
      default: { document: { run: { font: "TH Sarabun PSK", size: 32 } } },
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 },
          },
        },
        children: [new Paragraph("")],
      },
    ],
  });
  return new Uint8Array(await (await Packer.toBlob(document)).arrayBuffer());
}
class EditorBoundary extends Component<
  { children: ReactNode; onReset: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div role="alert" className="p-6 text-sm">
        <p>เปิดตัวแก้ไขเอกสารไม่สำเร็จ กรุณาเลือกไฟล์ .docx ใหม่</p>
        <button
          type="button"
          onClick={this.props.onReset}
          className="mt-3 rounded-lg border px-4 py-2"
        >
          เลือกไฟล์ใหม่
        </button>
      </div>
    ) : (
      this.props.children
    );
  }
}

export default function DocxWorkspace({
  school,
  date,
  rows,
  layout,
  preview,
  active,
  onWorkspaceState,
  onPreviewChange,
  expandedChoice,
  setExpanded,
  user,
  demo,
  viewAsUid,
}: {
  user?: User;
  demo?: boolean;
  viewAsUid?: string;
  school: string;
  date: string;
  rows: BalanceRow[];
  layout: ReportLayout;
  preview: boolean;
  active: boolean;
  expandedChoice: boolean;
  setExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  onWorkspaceState: (state: { ready: boolean; expanded: boolean }) => void;
  onPreviewChange: (value: boolean) => void;
}) {
  const readOnly = useFinanceReadOnly();
  const [guides, setGuides] = useState(false);
  const expanded = active && expandedChoice;
  const editor = useRef<Pick<DocxEditorRef, "save" | "exec"> | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [previewBytes, setPreviewBytes] = useState<Uint8Array>();
  useEffect(() => {
    if (!preview) return;
    let active = true;
    void editor.current
      ?.save()
      .then((buffer) => {
        if (active && buffer) setPreviewBytes(new Uint8Array(buffer));
        else if (active) {
          toast.error("เอกสารยังไม่พร้อมแสดงตัวอย่าง");
          onPreviewChange(false);
        }
      })
      .catch(() => {
        if (active) {
          toast.error("เปิดตัวอย่าง Word ไม่สำเร็จ");
          onPreviewChange(false);
        }
      });
    return () => {
      active = false;
    };
  }, [preview, onPreviewChange]);
  const [bytes, setBytes] = useState<Uint8Array>();
  const [name, setName] = useState("เอกสารใหม่.docx");
  const nameRef = useRef(name);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    onWorkspaceState({ ready: ready && !busy, expanded });
  }, [ready, busy, expanded, onWorkspaceState]);
  const [dirty, setDirty] = useState(false);
  const [revision, setRevision] = useState(0);
  const dirtyRevision = useRef(0);
  const savedRevision = useRef(0);
  const generation = useRef(0);
  const serialSave = useRef(Promise.resolve());
  const [savedAt, setSavedAt] = useState<number>();
  const [draftError, setDraftError] = useState("");
  const [conflictRemote, setConflictRemote] = useState<RemoteWordDraft>();
  const [documentKey, setDocumentKey] = useState(0);
  const [replacement, setReplacement] = useState<{
    kind: "blank" | "file";
    file?: File;
  } | null>(null);
  const dataVersion = activeDataVersion();
  const cloudEnabled = !!user && !demo;
  const cloudVersion = useRef("");
  const cloudReady = useRef(false);
  const draftKey = `${user?.uid || auth.currentUser?.uid || "demo"}:${viewAsUid || "self"}:${dataVersion}:${school}`;
  const initialReport = useRef({ school, date, rows, layout });
  const alive = useRef(true);
  const preparedDocument = useRef("");
  useEffect(() => {
    if (!ready || readOnly) return;
    const preparationKey = `${documentKey}:${rows.length}`;
    if (preparedDocument.current === preparationKey) return;
    preparedDocument.current = preparationKey;
    let active = true;
    const identity = generation.current;
    const revisionAtStart = dirtyRevision.current;
    void (async () => {
      const buffer = await editor.current?.save();
      if (!buffer) return;
      const { fillEmptyReportTable, repairReportTableLayout } =
        await import("../const/fillEmptyReportTable");
      const populated = await fillEmptyReportTable(buffer, rows);
      const reflowed = populated
        ? await repairReportTableLayout(new Uint8Array(populated).buffer)
        : null;
      const updated = reflowed || populated;
      if (
        !updated ||
        !active ||
        identity !== generation.current ||
        revisionAtStart !== dirtyRevision.current
      )
        return;
      generation.current++;
      dirtyRevision.current++;
      preparedDocument.current = `${documentKey + 1}:${rows.length}`;
      setReady(false);
      setDirty(true);
      setBytes(updated);
      setDocumentKey((value) => value + 1);
      if (populated)
        toast.success("เติมรายการและยอดเงินจริงลงในตาราง Word แล้ว");
    })().catch(() => {
      if (active) toast.error("จัดตารางรายงานไม่สำเร็จ ร่างเดิมยังอยู่ครบ");
    });
    return () => {
      active = false;
    };
  }, [ready, rows, readOnly, documentKey]);
  useEffect(() => {
    if (!expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", close);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", close);
    };
  }, [expanded]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    nameRef.current = name;
  }, [name]);
  useEffect(() => {
    let active = true;
    void (async () => {
      let initial: Uint8Array | undefined;
      let saved;
      try {
        saved = await readDocxDraft(draftKey);
        if (!saved && !viewAsUid)
          saved = await readDocxDraft(
            `${user?.uid || auth.currentUser?.uid || "demo"}:${dataVersion}:${school}`,
          );
      } catch {
        /* cloud can still restore the document */
      }
      cloudReady.current = false;
      cloudVersion.current = saved?.cloudVersion || "";
      if (cloudEnabled && user) {
        try {
          const remote = await readWordDocument(user, school, viewAsUid);
          if (!active) return;
          cloudVersion.current = remote?.version || "";
          if (
            saved &&
            ((saved.pendingCloud &&
              (saved.cloudVersion || "") !== cloudVersion.current) ||
              (!saved.cloudVersion && remote))
          ) {
            setDraftError(
              "ร่างในเครื่องกับระบบเป็นคนละเวอร์ชัน จึงหยุดบันทึกทับ กรุณาดาวน์โหลดร่างนี้เก็บไว้ก่อน",
            );
            setConflictRemote(remote);
            cloudVersion.current = saved.cloudVersion || "";
          } else {
            cloudReady.current = true;
            if (remote && !saved?.pendingCloud) saved = remote;
          }
        } catch {
          if (active)
            setDraftError(
              "โหลด Word จากระบบไม่สำเร็จ ใช้ร่างในเครื่องชั่วคราว และยังไม่บันทึกทับระบบ กรุณาลองเปิดหน้าใหม่เมื่อเชื่อมต่อได้",
            );
        }
      }
      if (saved?.bytes?.byteLength) {
        initial = new Uint8Array(saved.bytes);
        if (active) {
          setName(saved.name);
          setSavedAt(saved.savedAt);
          if (saved.pendingCloud || (cloudEnabled && !saved.cloudVersion)) {
            dirtyRevision.current++;
            setDirty(true);
            setRevision((value) => value + 1);
          }
        }
      }
      if (!initial) {
        const { buildReportWord } =
          await import("../../exports/const/buildReportWord");
        initial = new Uint8Array(
          await (
            await buildReportWord({
              ...initialReport.current,
              config: defaultExportConfig,
            })
          ).arrayBuffer(),
        );
        if (active) {
          setName(`รายงานเงินคงเหลือ_${initialReport.current.date}.docx`);
          if (cloudEnabled) {
            dirtyRevision.current++;
            setDirty(true);
            setRevision((value) => value + 1);
          }
        }
      }
      initial ||= await blankWordDocument();
      if (active) setBytes(initial);
    })().catch(() => {
      if (active)
        toast.error(
          "สร้างเอกสารเริ่มต้นไม่สำเร็จ กรุณาเปิดไฟล์ .docx จากเครื่อง",
        );
    });
    return () => {
      active = false;
    };
  }, [draftKey, cloudEnabled, user, school, viewAsUid, dataVersion]);

  const persist = useCallback(
    (notify = false, saveToCloud = false) => {
      if (readOnly) return Promise.resolve();
      const identity = generation.current;
      let stage: "document" | "local" | "load" | "cloud" = "document";
      let localSaved = false;
      const job = serialSave.current
        .catch(() => undefined)
        .then(async () => {
          if (!alive.current || identity !== generation.current) return;
          const currentRevision = dirtyRevision.current;
          const buffer = await editor.current?.save();
          if (identity !== generation.current) return;
          if (!buffer) throw new Error("word_editor_not_ready");
          const at = Date.now();
          const draft = {
            name: docxFileName(nameRef.current),
            bytes: buffer,
            savedAt: at,
            cloudVersion: cloudVersion.current,
            pendingCloud: cloudEnabled,
          };
          stage = "local";
          await writeDocxDraft(draftKey, draft);
          localSaved = true;
          if (saveToCloud && cloudEnabled && user) {
            if (!cloudReady.current) {
              stage = "load";
              const remote = await readWordDocument(user, school, viewAsUid);
              if ((remote?.version || "") !== cloudVersion.current) {
                if (alive.current) setConflictRemote(remote);
                throw new Error("word_version_conflict");
              }
              cloudReady.current = true;
            }
            stage = "cloud";
            try {
              cloudVersion.current = await writeWordDocument(
                user,
                school,
                draft,
                cloudVersion.current,
                viewAsUid,
                dataVersion,
              );
            } catch (error) {
              if (axios.isAxiosError(error) && error.response?.status === 409) {
                cloudReady.current = false;
                try {
                  const remote = await readWordDocument(
                    user,
                    school,
                    viewAsUid,
                  );
                  if (alive.current) setConflictRemote(remote);
                } catch {
                  /* preserve local draft */
                }
              }
              throw error;
            }
            await writeDocxDraft(draftKey, {
              ...draft,
              cloudVersion: cloudVersion.current,
              pendingCloud: false,
            });
          }
          if (saveToCloud || !cloudEnabled)
            savedRevision.current = currentRevision;
          if (alive.current && identity === generation.current) {
            setSavedAt(at);
            if (saveToCloud || !cloudEnabled) setDraftError("");
            if (
              (saveToCloud || !cloudEnabled) &&
              currentRevision === dirtyRevision.current
            )
              setDirty(false);
            if (notify)
              toast.success(
                saveToCloud && cloudEnabled
                  ? "บันทึก Word ลงระบบแล้ว"
                  : "บันทึกร่าง Word ในเครื่องนี้แล้ว",
              );
          }
        });
      serialSave.current = job.catch(() => undefined);
      return job.catch((error: unknown) => {
        const message = wordSaveError(error, stage, localSaved);
        if (alive.current) setDraftError(message);
        if (notify) toast.error(message);
      });
    },
    [draftKey, readOnly, cloudEnabled, user, school, viewAsUid, dataVersion],
  );
  useLayoutEffect(
    () => () => {
      if (readOnly || dirtyRevision.current <= savedRevision.current) return;
      // Capture bytes before React detaches the editor on an in-app route change.
      const pending = editor.current?.save();
      if (!pending) return;
      const filename = docxFileName(nameRef.current);
      const at = Date.now();
      const captured = pending.catch(() => null);
      serialSave.current = serialSave.current
        .catch(() => undefined)
        .then(async () => {
          const buffer = await captured;
          if (buffer) {
            const draft = {
              name: filename,
              bytes: buffer,
              savedAt: at,
              cloudVersion: cloudVersion.current,
              pendingCloud: cloudEnabled,
            };
            await writeDocxDraft(draftKey, draft);
          }
        })
        .catch(() => {
          toast.error("เก็บร่าง Word ล่าสุดไม่สำเร็จ กรุณากลับไปตรวจเอกสาร");
        });
    },
    [draftKey, readOnly, cloudEnabled, user, school, viewAsUid, dataVersion],
  );
  useEffect(() => {
    if (!ready || !dirty || readOnly) return;
    const timer = window.setTimeout(() => void persist(), 1500);
    return () => window.clearTimeout(timer);
  }, [ready, dirty, revision, persist, readOnly]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !readOnly && dirty && currentLocation.key !== nextLocation.key,
  );
  const leaveDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (blocker.state === "blocked") leaveDialog.current?.showModal();
    else leaveDialog.current?.close();
  }, [blocker.state]);
  const saveAndLeave = async () => {
    setBusy(true);
    try {
      await persist(true, true);
      if (
        savedRevision.current === dirtyRevision.current &&
        blocker.state === "blocked"
      )
        blocker.proceed();
    } finally {
      setBusy(false);
    }
  };

  const download = async () => {
    if (readOnly || busy || !ready) return;
    setBusy(true);
    try {
      const buffer = await editor.current?.save();
      if (!buffer) throw new Error("not_ready");
      const url = URL.createObjectURL(new Blob([buffer], { type: DOCX_MIME }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = docxFileName(nameRef.current);
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      toast.success("ดาวน์โหลดไฟล์ Word แล้ว");
      await persist();
    } catch {
      toast.error("ดาวน์โหลด .docx ไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      if (alive.current) setBusy(false);
    }
  };
  const replaceDocument = async (request: NonNullable<typeof replacement>) => {
    if (readOnly || busy) return;
    setBusy(true);
    try {
      let next: Uint8Array;
      let nextName = "เอกสารใหม่.docx";
      if (request.kind === "file" && request.file) {
        const {readWordTemplate}=await import("../const/readWordTemplate");
        const imported=await readWordTemplate(request.file);
        next = new Uint8Array(imported.bytes);
        nextName = imported.name;
      } else next = await blankWordDocument();
      generation.current++;
      dirtyRevision.current++;
      setReady(false);
      setDirty(true);
      setName(docxFileName(nextName));
      setBytes(next);
      setDocumentKey((value) => value + 1);
      setReplacement(null);
      setSavedAt(undefined);
      if(request.kind==="file")toast.success("นำเข้าเทมเพลตแล้ว แก้ไขได้ทันที และกดบันทึกลงระบบเมื่อต้องการใช้งาน");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "เปิดเอกสารไม่สำเร็จ",
      );
    } finally {
      setBusy(false);
    }
  };
  const choose = (request: NonNullable<typeof replacement>) => {
    if (readOnly || busy) return;
    if (bytes) setReplacement(request);
    else void replaceDocument(request);
  };
  const button =
    "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold disabled:opacity-40 dark:border-slate-700";
  return (
    <section
      className={`word-workspace-layout ${expanded ? "word-workspace-expanded fixed inset-0 z-[120] bg-slate-100 p-2 dark:bg-slate-950" : ""}`}
    >
      <dialog
        ref={leaveDialog}
        className="fixed inset-0 m-auto w-[min(92vw,440px)] rounded-2xl bg-white p-6 text-slate-900 shadow-xl backdrop:bg-black/50"
        aria-labelledby="word-leave-title"
        onCancel={(event) => {
          event.preventDefault();
          if (!busy && blocker.state === "blocked") blocker.reset();
        }}
      >
        <h2 id="word-leave-title" className="text-lg font-bold">
          ต้องการบันทึกเอกสารก่อนออกหรือไม่?
        </h2>
        <p className="mt-3 text-sm">
          มีการแก้ไขที่ยังไม่ได้บันทึก{cloudEnabled ? "ลงระบบ" : ""}{" "}
          ร่างในเครื่องจะยังเก็บไว้
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            className={button}
            onClick={() => {
              if (blocker.state === "blocked") blocker.reset();
            }}
          >
            แก้ไขต่อ
          </button>
          <button
            type="button"
            disabled={busy}
            className={button}
            onClick={() => {
              if (blocker.state === "blocked") blocker.proceed();
            }}
          >
            ออกโดยไม่บันทึกลงระบบ
          </button>
          <button
            type="button"
            disabled={busy || !ready}
            className={`${button} bg-blue-700 text-white`}
            onClick={() => void saveAndLeave()}
          >
            {busy ? "กำลังบันทึก…" : "บันทึกแล้วออก"}
          </button>
        </div>
      </dialog>
      {preview && previewBytes && (
        <WordPreviewModal
          bytes={previewBytes}
          name={name}
          readOnly={readOnly}
          onClose={() => {
            setPreviewBytes(undefined);
            onPreviewChange(false);
          }}
        />
      )}
      <aside
        aria-label="ขั้นตอนจัดการเอกสาร Word"
        className="word-workspace-actions rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <h3 className="font-bold">จัดการเอกสาร Word</h3>
        <p role="status" className="mt-1 text-xs text-slate-500">
          {dirty
            ? "กำลังรอบันทึกร่าง…"
            : savedAt
              ? `บันทึกร่าง ${new Date(savedAt).toLocaleTimeString("th-TH")}`
              : "เอกสารใหม่"}
        </p>
        <ol className="word-document-steps mt-5 grid gap-5">
          <li className="relative">
            <h4 className="mb-3 flex items-center gap-2 text-sm font-bold">
              <span className="word-step-number">1</span> เริ่มเอกสาร
            </h4>
            <div className="grid gap-2">
              <button
                type="button"
                disabled={readOnly || busy}
                onClick={() => input.current?.click()}
                className={button}
              >
                <FolderOpen size={16} /> นำเข้าเทมเพลต Word
              </button>
              <button
                type="button"
                disabled={readOnly || busy}
                onClick={() => choose({ kind: "blank" })}
                className={button}
              >
                <FilePlus2 size={16} /> เอกสารเปล่า
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              วันที่ {date} · {rows.filter((row) => !row.group).length} รายการ
              <br />
              นำเข้า .docx / .dotx ได้ ไม่บันทึกทับระบบจนกดยืนยัน
              <br />
              ตารางรายงานเริ่มต้นนำเข้าอัตโนมัติ · การแก้ไข Word
              ไม่เปลี่ยนยอดในระบบ
            </p>
          </li>
          <li className="relative">
            <h4 className="mb-3 flex items-center gap-2 text-sm font-bold">
              <span className="word-step-number">2</span> ตรวจเอกสาร
            </h4>
            <div className="grid gap-2">
              <button
                type="button"
                onClick={() => setExpanded((value) => !value)}
                className={button}
                aria-pressed={expanded}
              >
                {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                {expanded ? "ออกจากเต็มหน้าจอ" : "ขยายพื้นที่เขียน"}
              </button>
            </div>
          </li>
          <li className="relative">
            <h4 className="mb-3 flex items-center gap-2 text-sm font-bold">
              <span className="word-step-number">3</span> บันทึกและดาวน์โหลด
            </h4>
            <div className="grid gap-2">
              <button
                type="button"
                disabled={readOnly || busy || !ready}
                onClick={() => void persist(true, true)}
                className={button}
              >
                <Save size={16} />{" "}
                {cloudEnabled ? "บันทึกลงระบบ" : "บันทึกร่างในเครื่อง"}
              </button>
              <button
                type="button"
                disabled={readOnly || busy || !ready}
                onClick={() => void download()}
                className={`${button} border-blue-600 bg-blue-600 text-white`}
              >
                <Download size={16} /> ดาวน์โหลด .docx
              </button>
            </div>
          </li>
        </ol>
        <input
          ref={input}
          type="file"
          accept=".docx,.dotx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.wordprocessingml.template"
          className="sr-only"
          aria-label="นำเข้าเทมเพลต Word .docx หรือ .dotx"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) choose({ kind: "file", file });
          }}
        />
        {draftError && (
          <p role="alert" className="mt-3 text-sm text-amber-600">
            {draftError}
          </p>
        )}
        {conflictRemote && (
          <button
            type="button"
            disabled={readOnly || busy}
            className={`${button} mt-2`}
            onClick={() => {
              setBusy(true);
              void (async () => {
                const local = await editor.current?.save();
                if (local) {
                  const url = URL.createObjectURL(
                    new Blob([local], { type: DOCX_MIME }),
                  );
                  const anchor = document.createElement("a");
                  anchor.href = url;
                  anchor.download = `สำรองร่าง_${docxFileName(nameRef.current)}`;
                  anchor.click();
                  setTimeout(() => URL.revokeObjectURL(url), 60000);
                  await writeDocxDraft(`${draftKey}:backup:${Date.now()}`, {
                    name: nameRef.current,
                    bytes: local,
                    savedAt: Date.now(),
                  });
                }
                cloudVersion.current = conflictRemote.version;
                cloudReady.current = true;
                generation.current++;
                dirtyRevision.current++;
                savedRevision.current = dirtyRevision.current;
                await writeDocxDraft(draftKey, conflictRemote);
                setSavedAt(conflictRemote.savedAt);
                setReady(false);
                setDirty(false);
                setBytes(new Uint8Array(conflictRemote.bytes));
                setName(conflictRemote.name);
                setDocumentKey((value) => value + 1);
                setConflictRemote(undefined);
                setDraftError("");
              })()
                .catch(() =>
                  toast.error("เปิดฉบับในระบบไม่สำเร็จ ร่างเดิมยังอยู่"),
                )
                .finally(() => setBusy(false));
            }}
          >
            สำรองร่างนี้และเปิดฉบับในระบบ
          </button>
        )}
        {readOnly && (
          <p className="mt-3 text-sm text-amber-600">
            แพ็กเกจหมดอายุ ดูเอกสารได้อย่างเดียว
          </p>
        )}
        {replacement && (
          <div
            role="alert"
            className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100"
          >
            <p>
              นำเข้า{" "}
              {replacement.kind === "file"
                ? replacement.file?.name
                : "เอกสารเปล่า"}{" "}
              แทนเอกสารปัจจุบัน? ร่างเดิมในเครื่องนี้จะถูกแทนที่
              กรุณาดาวน์โหลดเก็บไว้ก่อนหากต้องการ
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void replaceDocument(replacement)}
                className={button}
              >
                นำเข้าและแก้ไข
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setReplacement(null)}
                className={button}
              >
                ยกเลิก
              </button>
            </div>
          </div>
        )}
      </aside>
      <div
        data-guides={guides}
        className={`word-workspace-editor docx-workspace min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 ${expanded ? "min-h-0 h-full" : "h-[max(560px,80dvh)]"}`}
      >
        {!bytes ? (
          <DocumentSkeleton label="กำลังเตรียมเอกสาร Word…"/>
        ) : (
          <EditorBoundary
            key={documentKey}
            onReset={() => input.current?.click()}
          >
            <LocaleProvider i18n={wordLocale}>
              <DocxEditor.Root
                document={bytes}
                fonts={fonts}
                locale="th-TH"
                colorMode="light"
                mode={readOnly || preview ? "view" : "edit"}
                onReady={(instance) => {
                  editor.current = {
                    save: () => instance.save(),
                    exec: (command, options) => instance.exec(command, options),
                  };
                  setReady(true);
                }}
                onChange={(change) => {
                  if (change.source || readOnly) return;
                  dirtyRevision.current++;
                  setDirty(true);
                  setRevision((v) => v + 1);
                }}
              >
                <div
                  data-preview={preview}
                  className="word-editor-frame flex h-full min-h-0 flex-col"
                  onKeyDownCapture={(event) => {
                    if (
                      event.key === "Tab" &&
                      event.ctrlKey &&
                      !event.altKey &&
                      !event.metaKey &&
                      !event.shiftKey &&
                      event.target instanceof HTMLElement &&
                      event.target.closest('[contenteditable="true"]')
                    ) {
                      event.preventDefault();
                      event.stopPropagation();
                      if (!readOnly && !preview && ready && !busy)
                        editor.current?.exec({
                          type: "insertText",
                          text: "\t",
                        });
                      return;
                    }
                    if (!(event.ctrlKey || event.metaKey) || event.altKey)
                      return;
                    if (event.key.toLowerCase() === "s") {
                      event.preventDefault();
                      if (!readOnly && ready && !busy) void persist(true, true);
                    } else if (event.key.toLowerCase() === "o") {
                      event.preventDefault();
                      if (!readOnly && !busy) input.current?.click();
                    }
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2">
                    <input
                      aria-label="ชื่อเอกสาร"
                      value={name}
                      readOnly={readOnly || preview}
                      className="min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none"
                      onChange={(event) => {
                        setName(event.target.value);
                        dirtyRevision.current++;
                        setDirty(true);
                        setRevision((v) => v + 1);
                      }}
                    />
                    <span className="text-xs text-slate-500">
                      {readOnly
                        ? "อ่านอย่างเดียว"
                        : "บันทึกร่างอัตโนมัติในเครื่อง"}
                    </span>
                  </div>
                  {!preview && (
                    <WordRibbon
                      rulers={guides}
                      onRulersChange={setGuides}
                      readOnly={readOnly}
                    />
                  )}
                  {guides && !preview && (
                    <DocxEditor.HorizontalRuler unit="cm" />
                  )}
                  <DocxEditor.Viewport className="min-h-0 flex-1">
                    <DocxEditor.Loading />
                    <DocxEditor.Content />
                    {guides && !preview && (
                      <DocxEditor.VerticalRuler unit="cm" />
                    )}
                    {!preview && <DocxEditor.HeaderFooterChrome />}
                  </DocxEditor.Viewport>
                  <DocxEditor.ContextMenu />
                  <DocxEditor.HyperLink />
                  <DocxEditor.OpenFailure
                    title="เปิดไฟล์ Word ไม่สำเร็จ"
                    message="ไฟล์อาจเสียหายหรือมีรูปแบบที่ยังไม่รองรับ ลองบันทึกเป็น .docx ใหม่จาก Word"
                    closeLabel="ปิด"
                  />
                </div>
              </DocxEditor.Root>
            </LocaleProvider>
          </EditorBoundary>
        )}
      </div>
    </section>
  );
}
