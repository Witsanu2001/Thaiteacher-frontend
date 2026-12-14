import {DocumentSkeleton} from "../../shared/components/LoadingSkeleton";
import {loadReportPreviewFormat,saveReportPreviewFormat,type ReportPreviewFormat} from "../../shared/funtion/reportPreviewPreference";
import ModalPortal from "../../shared/components/ModalPortal";
import { useFinanceReadOnly } from "../../shared/FinanceAccess";
import type { User } from "firebase/auth";
import { lazy, Suspense, useEffect, useState, type CSSProperties } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  FileSpreadsheet,
  Italic,
  Maximize2,
  Minimize2,
  Plus,
  Trash2,
  Underline,
  X,
} from "lucide-react";
import ReportPageCanvas from "../../shared/components/ReportPageCanvas";
import {
  defaultTableHeaders,
  loadReportLayout,
  signatureText,
  newId,
  saveReportLayout,
  type ReportBlock,
  type ReportBlockType,
  type ReportLayout,
} from "../../shared/funtion/reportPageLayout";

type Selection = { page: number; row: number; slot: number };
import type { BalanceRow } from "../../shared/funtion/types";
const DocxWorkspace = lazy(() => import("./components/DocxWorkspace"));
const choices: { type: ReportBlockType; label: string; hint: string }[] = [
  { type: "text", label: "ข้อความ", hint: "พิมพ์ข้อความได้หลายบรรทัด" },
  { type: "date", label: "วันที่", hint: "กำหนดรูปแบบวัน เดือน ปี" },
  {
    type: "signature",
    label: "ลงชื่อ / ตำแหน่ง",
    hint: "พิมพ์ชื่อและตำแหน่งเอง",
  },
  { type: "divider", label: "เส้นคั่น", hint: "เพิ่มเส้นแบ่งส่วนเอกสาร" },
  { type: "table", label: "ตารางรายงาน", hint: "ปรับหัวตารางและตัวอักษร" },
];
export default function ReportFormSettingsPage({
  school,
  date,
  rows,
  onPreview,
  user,
  demo,
  viewAsUid,
}: {
  school: string;
  date: string;
  rows: BalanceRow[];
  onPreview?: () => void;
  user?: User;
  demo?: boolean;
  viewAsUid?: string;
}) {
  const readOnly = useFinanceReadOnly();
  const [previewFormat,setPreviewFormat]=useState(()=>loadReportPreviewFormat(school));
  useEffect(()=>setPreviewFormat(loadReportPreviewFormat(school)),[school]);
  const [editorMode, setEditorMode] = useState<"layout" | "word">("layout");
  const [wordOpened, setWordOpened] = useState(false);
  const [wordPreview, setWordPreview] = useState(false);
  const [wordExpanded,setWordExpanded]=useState(false);
  const [wordState, setWordState] = useState({ ready: false, expanded: false });
  const [layout, setLayout] = useState<ReportLayout>(() =>
    loadReportLayout(school),
  );
  const [selected, setSelected] = useState<Selection | null>(null);
  const [menu, setMenu] = useState<{ page: number; row: number } | null>(null);
  useEffect(() => {
    const onTourStep = (event: Event) => {
      const detail = (event as CustomEvent<{ path: string; target: string }>)
        .detail;
      if (detail.path !== "/finance/report-settings") return;
      setEditorMode("layout");
      const target = detail.target;
      setMenu(target === "report-row-options" ? { page: 0, row: 0 } : null);
      const rowForType: Record<string, number> = {
        "report-editor-choice": 0,
        "report-editor-format": 0,
        "report-editor-text": 0,
        "report-editor-date": 2,
        "report-editor-table": 3,
        "report-editor-signature": 4,
      };
      const row = rowForType[target];
      if (row === undefined) {
        setSelected(null);
        return;
      }
      const page = layout.pages[0];
      const actualRow =
        page?.rows.findIndex((item) =>
          item.blocks.some(
            (itemBlock) =>
              itemBlock?.type ===
              (target === "report-editor-date"
                ? "date"
                : target === "report-editor-table"
                  ? "table"
                  : target === "report-editor-signature"
                    ? "signature"
                    : "text"),
          ),
        ) ?? -1;
      const selectedRow =
        actualRow >= 0
          ? actualRow
          : Math.min(row, (page?.rows.length ?? 1) - 1);
      const slot = Math.max(
        0,
        page?.rows[selectedRow]?.blocks.findIndex(Boolean) ?? 0,
      );
      setSelected({ page: 0, row: selectedRow, slot });
    };
    window.addEventListener("thaiteacher:tour-step", onTourStep);
    return () =>
      window.removeEventListener("thaiteacher:tour-step", onTourStep);
  }, [layout]);
  const update = (fn: (draft: ReportLayout) => void) => {
    if (readOnly) return;
    const draft = structuredClone(layout);
    fn(draft);
    setLayout(draft);
    saveReportLayout(school, draft);
  };
  const rowAt = (l: ReportLayout, p: number, r: number) => l.pages[p].rows[r];
  const block = selected
    ? layout.pages[selected.page].rows[selected.row].blocks[selected.slot]
    : null;
  const editorStyle: CSSProperties | undefined = block
    ? {
        textAlign: block.align || "left",
        fontSize: `${block.fontSize || 12}pt`,
        fontWeight: block.bold === false ? 400 : 600,
        fontStyle: block.italic ? "italic" : "normal",
        textDecoration: block.underline ? "underline" : "none",
      }
    : undefined;
  const setBlock = (patch: Partial<ReportBlock> | null) => {
    if (!selected) return;
    update((l) => {
      const row = rowAt(l, selected.page, selected.row);
      row.blocks[selected.slot] =
        patch === null
          ? null
          : {
              ...(row.blocks[selected.slot] || { id: newId(), type: "text" }),
              ...patch,
            };
    });
  };
  const changeColumns = (count: 1 | 2 | 3) => {
    if (!menu) return;
    update((l) => {
      const page = l.pages[menu.page],
        row = page.rows[menu.row],
        extra = row.blocks.slice(count).filter(Boolean);
      row.columns = count;
      row.blocks = [
        ...row.blocks.slice(0, count),
        ...Array(Math.max(0, count - row.blocks.length)).fill(null),
      ];
      extra.forEach((b, i) =>
        page.rows.splice(menu.row + 1 + i, 0, {
          id: newId(),
          columns: 1,
          blocks: [b],
        }),
      );
    });
    setMenu(null);
  };
  const insertRow = (page: number, row: number, below: boolean) => {
    update((l) =>
      l.pages[page].rows.splice(row + (below ? 1 : 0), 0, {
        id: newId(),
        columns: 3,
        blocks: [null, null, null],
      }),
    );
    setMenu(null);
  };
  const addRow = (page: number) =>
    update((l) =>
      l.pages[page].rows.push({
        id: newId(),
        columns: 3,
        blocks: [null, null, null],
      }),
    );
  const addPage = () =>
    update((l) =>
      l.pages.push({
        id: newId(),
        rows: [{ id: newId(), columns: 3, blocks: [null, null, null] }],
      }),
    );
  return (
    <div className="mx-auto ">
      <div
        className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 ${editorMode === "word" && wordState.expanded ? "fixed inset-x-2 top-2 z-[130]" : ""}`}
      >
        <div className="w-full min-w-0 md:w-auto">
          <p className="mb-2 text-xs font-medium text-slate-500">แก้ไขแบบฟอร์มรายงาน</p>
        <div
          role="tablist"
          aria-label="รูปแบบตัวแก้ไขรายงาน"
          className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-950 md:flex md:flex-wrap"
        >
          {(
            [
              { id: "layout", title: "สำเร็จรูป" },
              { id: "word", title: "Word (.docx)" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              id={`report-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={editorMode === tab.id}
              aria-controls={`report-panel-${tab.id}`}
              tabIndex={editorMode === tab.id ? 0 : -1}
              onClick={() => {
                setEditorMode(tab.id);
                if (tab.id === "word") setWordOpened(true);
                setSelected(null);
                setMenu(null);
              }}
              onKeyDown={(event) => {
                if (
                  !["ArrowLeft", "ArrowRight", "Home", "End"].includes(
                    event.key,
                  )
                )
                  return;
                event.preventDefault();
                const next =
                  event.key === "Home"
                    ? "layout"
                    : event.key === "End"
                      ? "word"
                      : editorMode === "layout"
                        ? "word"
                        : "layout";
                setEditorMode(next);
                if (next === "word") setWordOpened(true);
                setSelected(null);
                setMenu(null);
                document.getElementById(`report-tab-${next}`)?.focus();
              }}
              className={`rounded-lg px-4 py-2.5 text-sm font-semibold ${editorMode === tab.id ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}
            >
              {tab.title}
            </button>
          ))}
        </div>
        </div>
        <div data-report-toolbar-actions className="grid w-full min-w-0 grid-cols-2 items-end gap-2 md:flex md:w-auto md:flex-wrap">
          <label className="order-1 flex min-w-0 flex-col gap-1 text-xs md:flex-row md:items-center md:gap-2 md:text-sm">
            <span className="text-slate-500 dark:text-slate-400">Preview ใช้</span>
            <select aria-label="รูปแบบ Preview ภาพรวมงบประมาณ" disabled={readOnly} value={previewFormat}
              onChange={event=>{const value=event.target.value as ReportPreviewFormat;setPreviewFormat(value);saveReportPreviewFormat(school,value);}}
              className="h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 !pr-9 text-xs dark:border-slate-700 dark:bg-slate-900 md:w-auto md:!pr-11 md:text-sm">
              <option value="layout">สำเร็จรูป</option>
              <option value="word">Word (.docx)</option>
            </select>
          </label>
        {editorMode==="word"&&<button type="button" aria-pressed={wordExpanded}
          onClick={()=>setWordExpanded(value=>!value)}
          className="order-3 col-span-2 inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-semibold dark:border-slate-700 md:order-2 md:col-span-1">
          {wordExpanded?<Minimize2 size={17}/>:<Maximize2 size={17}/>}
          {wordExpanded?"ย่อหน้าจอ":"เต็มหน้าจอ"}
        </button>}
        <button
          data-tour="report-preview"
          type="button"
          disabled={editorMode === "layout" ? !onPreview : !wordState.ready}
          onClick={() => {
            if (editorMode === "layout") onPreview?.();
            else setWordPreview((value) => !value);
          }}
          aria-pressed={editorMode === "word" ? wordPreview : undefined}
          className="order-2 inline-flex h-10 min-w-0 items-center justify-center gap-2 rounded-lg bg-blue-700 px-2 text-sm font-semibold text-white disabled:opacity-40 md:order-3 md:h-auto md:min-h-10 md:shrink-0 md:px-4 md:py-2.5 md:text-base"
        >
          <FileSpreadsheet size={18} />
          ดูตัวอย่าง
        </button>
        </div>
      </div>
      <div
        id="report-panel-word"
        role="tabpanel"
        aria-labelledby="report-tab-word"
        hidden={editorMode !== "word"}
      >
        {wordOpened && (
          <Suspense
            fallback={
              <DocumentSkeleton label="กำลังโหลดตัวแก้ไข Word…"/>
            }
          >
            <DocxWorkspace
              key={`${user?.uid || "demo"}:${viewAsUid || "self"}:${school}`}
              school={school}
              date={date}
              rows={rows}
              layout={layout}
              expandedChoice={wordExpanded}
              setExpanded={setWordExpanded}
              preview={wordPreview}
              active={editorMode === "word"}
              onWorkspaceState={setWordState}
              onPreviewChange={setWordPreview}
              user={user}
              demo={demo}
              viewAsUid={viewAsUid}
            />
          </Suspense>
        )}
      </div>
      <div
        id="report-panel-layout"
        role="tabpanel"
        aria-labelledby="report-tab-layout"
        hidden={editorMode !== "layout"}
      >
        <div
          data-tour="form-canvas"
          className="overflow-x-auto rounded-2xl bg-slate-100 p-3 dark:bg-slate-950 sm:p-6"
        >
          <div className="min-w-[560px]">
            <ReportPageCanvas
              layout={layout}
              date={date}
              onSlot={
                readOnly
                  ? undefined
                  : (page, row, slot) => {
                      if (readOnly) return;
                      setSelected({ page, row, slot });
                      setMenu(null);
                    }
              }
              onRowMenu={
                readOnly
                  ? undefined
                  : (page, row) => {
                      if (readOnly) return;
                      setMenu({ page, row });
                      setSelected(null);
                    }
              }
            />
          </div>
        </div>
        {layout.pages.map((p, i) => (
          <div
            key={p.id}
            className="mx-auto flex max-w-[210mm] justify-end gap-2 py-3"
          >
            <button
              type="button"
              title={
                readOnly ? "แพ็กเกจหมดอายุ กรุณาต่ออายุเพื่อใช้งาน" : undefined
              }
              disabled={readOnly}
              onClick={() => addRow(i)}
              data-tour={i === 0 ? "report-add-row" : undefined}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-300 px-3 py-2 text-sm text-blue-700 dark:text-blue-300"
            >
              <Plus size={16} /> เพิ่มแถว หน้า {i + 1}
            </button>
            {layout.pages.length > 1 && (
              <button
                type="button"
                title={
                  readOnly
                    ? "แพ็กเกจหมดอายุ กรุณาต่ออายุเพื่อใช้งาน"
                    : undefined
                }
                disabled={readOnly}
                onClick={() => update((l) => l.pages.splice(i, 1))}
                className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-600"
              >
                ลบหน้า
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          title={
            readOnly ? "แพ็กเกจหมดอายุ กรุณาต่ออายุเพื่อใช้งาน" : undefined
          }
          disabled={readOnly}
          onClick={addPage}
          data-tour="report-add-page"
          className="my-4 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-blue-300 py-5 text-blue-700 dark:text-blue-300"
        >
          <Plus size={20} /> เพิ่มหน้ากระดาษ
        </button>
        {menu && (
          <ModalPortal><div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4"
            onClick={() => setMenu(null)}
          >
            <div
              data-tour="report-row-options"
              className="w-full max-w-sm rounded-2xl bg-white p-5 text-slate-900 shadow-xl dark:bg-slate-900 dark:text-white"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-bold">จัดแถว</h3>
                <button onClick={() => setMenu(null)} aria-label="ปิด">
                  <X size={20} />
                </button>
              </div>
              <p className="mb-2 text-sm text-slate-500">จำนวนช่องในแถว</p>
              <div className="grid grid-cols-3 gap-2">
                {([1, 2, 3] as const).map((n) => (
                  <button
                    key={n}
                    onClick={() => changeColumns(n)}
                    className="rounded-lg border border-blue-200 py-3 text-blue-700 dark:text-blue-300"
                  >
                    {n} ช่อง
                  </button>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  onClick={() => insertRow(menu.page, menu.row, false)}
                  className="rounded-lg border border-blue-200 py-3 text-sm text-blue-700"
                >
                  + แทรกด้านบน
                </button>
                <button
                  onClick={() => insertRow(menu.page, menu.row, true)}
                  className="rounded-lg border border-blue-200 py-3 text-sm text-blue-700"
                >
                  + แทรกด้านล่าง
                </button>
              </div>
              <button
                onClick={() => {
                  update((l) => l.pages[menu.page].rows.splice(menu.row, 1));
                  setMenu(null);
                }}
                className="mt-5 flex items-center gap-2 text-sm text-red-600"
              >
                <Trash2 size={16} /> ลบแถว
              </button>
            </div>
          </div></ModalPortal>
        )}
        {selected && (
          <ModalPortal><div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-2 sm:p-5"
            onClick={() => setSelected(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="report-slot-title"
              className="flex max-h-[calc(100dvh-1rem)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white text-slate-900 shadow-2xl dark:bg-slate-900 dark:text-white sm:max-h-[calc(100dvh-2.5rem)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-700 sm:px-6">
                <div>
                  <h3 id="report-slot-title" className="text-lg font-bold">
                    เนื้อหาในช่องนี้
                  </h3>
                  <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                    กำลังแก้ช่องที่เลือกบนหน้ากระดาษที่ {selected.page + 1} ·
                    ระบบบันทึกให้ทันที
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="ปิด"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="min-h-0 overflow-y-auto px-5 py-5 sm:px-6">
                <div className="grid gap-6 md:grid-cols-[240px_minmax(0,1fr)] lg:gap-8">
                  <div className="min-w-0">
                    <p className="mb-3 text-sm font-semibold text-slate-800 dark:text-slate-100">
                      1. เลือกสิ่งที่จะแสดง
                    </p>
                    <div
                      data-tour="report-editor-choice"
                      className="grid gap-2 sm:grid-cols-2 md:grid-cols-1"
                    >
                      {choices.map((c) => (
                        <button
                          key={c.type}
                          onClick={() => setBlock({ type: c.type, ...(c.type === "signature" && block?.type !== "signature" ? { align: "center" as const } : {}) })}
                          aria-pressed={block?.type === c.type}
                          className={`min-h-16 rounded-xl border p-3 text-left text-sm transition-colors ${block?.type === c.type ? "border-blue-600 bg-blue-50 text-blue-800 ring-1 ring-blue-600 dark:bg-blue-950/50 dark:text-blue-200" : "border-slate-200 bg-white text-slate-900 hover:border-blue-300 hover:bg-blue-50/50 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"}`}
                        >
                          <span className="block font-semibold">{c.label}</span>
                          <span className="mt-0.5 block text-xs opacity-70">
                            {c.hint}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <p className="mb-3 text-sm font-semibold text-slate-800 dark:text-slate-100">
                      2. กรอกรายละเอียด
                    </p>
                    {block &&
                      block.type !== "table" &&
                      block.type !== "divider" && (
                        <div
                          data-tour="report-editor-format"
                          className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60"
                        >
                          <p className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                            จัดรูปแบบข้อความทั้งช่อง
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <div
                              className="flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-600 dark:bg-slate-900"
                              aria-label="จัดตำแหน่งข้อความ"
                            >
                              {(
                                [
                                  {
                                    value: "left",
                                    label: "ชิดซ้าย",
                                    Icon: AlignLeft,
                                  },
                                  {
                                    value: "center",
                                    label: "กึ่งกลาง",
                                    Icon: AlignCenter,
                                  },
                                  {
                                    value: "right",
                                    label: "ชิดขวา",
                                    Icon: AlignRight,
                                  },
                                ] as const
                              ).map(({ value, label, Icon }) => (
                                <button
                                  key={value}
                                  type="button"
                                  title={label}
                                  aria-label={label}
                                  aria-pressed={
                                    (block.align || "left") === value
                                  }
                                  onClick={() => setBlock({ align: value })}
                                  className={`grid size-10 place-items-center rounded-md ${(block.align || "left") === value ? "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}
                                >
                                  <Icon size={18} />
                                </button>
                              ))}
                            </div>
                            <div
                              className="flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-600 dark:bg-slate-900"
                              aria-label="ลักษณะตัวหนังสือ"
                            >
                              {(
                                [
                                  {
                                    field: "bold",
                                    label: "ตัวหนา",
                                    Icon: Bold,
                                    active: block.bold !== false,
                                  },
                                  {
                                    field: "italic",
                                    label: "ตัวเอียง",
                                    Icon: Italic,
                                    active: block.italic === true,
                                  },
                                  {
                                    field: "underline",
                                    label: "ขีดเส้นใต้",
                                    Icon: Underline,
                                    active: block.underline === true,
                                  },
                                ] as const
                              ).map(({ field, label, Icon, active }) => (
                                <button
                                  key={field}
                                  type="button"
                                  title={label}
                                  aria-label={label}
                                  aria-pressed={active}
                                  onClick={() => setBlock({ [field]: !active })}
                                  className={`grid size-10 place-items-center rounded-md ${active ? "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}
                                >
                                  <Icon size={18} />
                                </button>
                              ))}
                            </div>
                            <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1 text-sm dark:border-slate-600 dark:bg-slate-900">
                              ขนาด
                              <button
                                type="button"
                                aria-label="ลดขนาดตัวหนังสือ"
                                onClick={() =>
                                  setBlock({
                                    fontSize: Math.max(
                                      8,
                                      (block.fontSize || 12) - 1,
                                    ),
                                  })
                                }
                                className="grid size-8 place-items-center rounded-md text-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                −
                              </button>
                              <input
                                type="number"
                                min={8}
                                max={24}
                                step={1}
                                aria-label="ขนาดตัวหนังสือ"
                                value={block.fontSize || 12}
                                onChange={(e) =>
                                  setBlock({
                                    fontSize: Math.min(
                                      24,
                                      Math.max(8, Number(e.target.value) || 12),
                                    ),
                                  })
                                }
                                className="w-12 bg-transparent text-center font-semibold outline-none"
                              />
                              <button
                                type="button"
                                aria-label="เพิ่มขนาดตัวหนังสือ"
                                onClick={() =>
                                  setBlock({
                                    fontSize: Math.min(
                                      24,
                                      (block.fontSize || 12) + 1,
                                    ),
                                  })
                                }
                                className="grid size-8 place-items-center rounded-md text-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                +
                              </button>
                            </label>
                          </div>
                        </div>
                      )}
                    {!block && (
                      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
                        เลือกประเภทเนื้อหาทางซ้ายก่อน แล้วช่องกรอกจะปรากฏตรงนี้
                      </div>
                    )}
                    {block?.type === "divider" && (
                      <div className="rounded-xl border border-blue-200 bg-blue-50 p-5 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
                        เส้นคั่นจะแสดงเต็มความกว้างของช่องบนหน้ากระดาษ
                      </div>
                    )}
                    {block?.type === "text" && (
                      <div>
                        <label className="mb-1 block text-sm font-medium">
                          พิมพ์ข้อความที่จะแสดง
                        </label>
                        <textarea
                          data-tour="report-editor-text"
                          value={block.text || ""}
                          onChange={(e) => setBlock({ text: e.target.value })}
                          style={editorStyle}
                          placeholder={
                            "ตัวอย่าง\nโรงเรียนบ้านไสขาม\nรายงานเงินคงเหลือประจำวัน"
                          }
                          rows={9}
                          className="mt-2 min-h-52 w-full resize-y rounded-xl border border-slate-300 bg-white p-4 font-sarabun text-lg leading-relaxed text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:focus:ring-blue-950"
                        />
                        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                          กด Enter เพื่อขึ้นบรรทัดใหม่ ·
                          ข้อความจะปรากฏในช่องที่เลือกบนหน้ากระดาษ
                        </p>
                      </div>
                    )}
                    {block?.type === "signature" && (
                      <div>
                        <label className="mb-1 block text-sm font-medium">
                          พิมพ์ข้อความลงชื่อและตำแหน่ง
                        </label>
                        <textarea
                          data-tour="report-editor-signature"
                          value={block.text ?? signatureText(block)}
                          onChange={(e) => setBlock({ text: e.target.value })}
                          onKeyDown={(e) => {
                            if (e.key !== "Tab" || e.shiftKey) return;
                            e.preventDefault();
                            const field = e.currentTarget;
                            const start = field.selectionStart;
                            const end = field.selectionEnd;
                            const next = `${field.value.slice(0, start)}    ${field.value.slice(start)}`;
                            setBlock({ text: next });
                            requestAnimationFrame(() =>
                              field.setSelectionRange(start + 4, end + 4),
                            );
                          }}
                          style={editorStyle}
                          rows={9}
                          placeholder="พิมพ์ข้อความทั้งหมดด้วยตัวเอง"
                          className="mt-2 min-h-52 w-full resize-y rounded-xl border border-slate-300 bg-white p-4 font-sarabun text-lg leading-relaxed text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:focus:ring-blue-950"
                        />
                        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                          พิมพ์เส้นจุด ชื่อ และตำแหน่งได้ตามแบบของโรงเรียน · กด
                          Tab เพื่อเว้นระยะ
                        </p>
                      </div>
                    )}
                    {block?.type === "table" && (
                      <div className="mt-4 space-y-4">
                        <fieldset className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                          <legend data-tour="report-editor-table" className="px-1 text-sm font-semibold">หัวตาราง</legend>
                        <div>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {defaultTableHeaders.map((label, i) => (
                              <label
                                key={i}
                                className="text-xs text-slate-600 dark:text-slate-300"
                              >
                                ช่องที่ {i + 1}
                                <textarea
                                  value={block.tableHeaders?.[i] ?? label}
                                  onChange={(e) => {
                                    const headers = defaultTableHeaders.map(
                                      (fallback, j) =>
                                        block.tableHeaders?.[j] ?? fallback,
                                    );
                                    headers[i] = e.target.value;
                                    setBlock({ tableHeaders: headers });
                                  }}
                                  rows={2}
                                  className="mt-1 w-full resize-y rounded-lg border border-slate-300 bg-white p-2 text-base text-slate-900"
                                />
                              </label>
                            ))}
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-xs text-slate-600 dark:text-slate-300">
                            สีพื้น
                            <select
                              value={block.tableHeaderColor || "white"}
                              onChange={(e) =>
                                setBlock({
                                  tableHeaderColor: e.target
                                    .value as ReportBlock["tableHeaderColor"],
                                })
                              }
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-base text-slate-900"
                            >
                              <option value="white">ขาว</option>
                              <option value="blue">ฟ้าอ่อน</option>
                              <option value="gray">เทาอ่อน</option>
                            </select>
                          </label>
                          <label className="flex items-end gap-2 pb-2 text-sm">
                            <input
                              type="checkbox"
                              checked={block.tableHeaderBold !== false}
                              onChange={(e) =>
                                setBlock({ tableHeaderBold: e.target.checked })
                              }
                            />{" "}
                            ตัวหนา
                          </label>
                        </div>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {defaultTableHeaders.map((label,i)=><label key={i} className="text-xs">จัดตำแหน่ง {label}
                              <select aria-label={`จัดตำแหน่งหัวตาราง ช่องที่ ${i+1}`} value={block.tableHeaderAligns?.[i] || block.tableHeaderAlign || "center"} onChange={e=>{const values=[...(block.tableHeaderAligns || [])];values[i]=e.target.value as "left"|"center"|"right";setBlock({tableHeaderAligns:values});}} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900">
                                <option value="left">ซ้าย</option><option value="center">กลาง</option><option value="right">ขวา</option>
                              </select>
                            </label>)}
                          </div>
                        </fieldset>
                        <fieldset className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                          <legend className="px-1 text-sm font-semibold">ตัวอักษรในตาราง</legend>
                        <div className="grid grid-cols-2 gap-3">
                          <label className="text-sm font-medium">
                            ขนาดตัวหนังสือในตาราง
                            <input
                              type="number"
                              min={8}
                              max={24}
                              step={1}
                              value={block.tableFontSize || 10}
                              onChange={(e) =>
                                setBlock({
                                  tableFontSize: Math.min(
                                    24,
                                    Math.max(8, Number(e.target.value) || 10),
                                  ),
                                })
                              }
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-base text-slate-900"
                            />
                          </label>
                          <label className="text-sm font-medium">
                            ขนาดตัวหนังสือหัวตาราง
                            <input
                              type="number"
                              min={8}
                              max={24}
                              step={1}
                              value={block.tableHeaderFontSize || 10}
                              onChange={(e) =>
                                setBlock({
                                  tableHeaderFontSize: Math.min(
                                    24,
                                    Math.max(8, Number(e.target.value) || 10),
                                  ),
                                })
                              }
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-base text-slate-900"
                            />
                          </label>
                        </div>
                          <label className="block text-sm">ช่องยอดเงินที่เป็นศูนย์
                            <select value={block.tableShowZero === false ? "blank" : "zero"} onChange={e=>setBlock({tableShowZero:e.target.value === "zero"})} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900">
                              <option value="zero">แสดง 0.00</option>
                              <option value="blank">เว้นว่าง</option>
                            </select>
                          </label>
                          <p className="text-xs text-slate-500">ใช้กับยอดเงินในตารางและแถวสรุป โดยยอดรวมยังคำนวณอัตโนมัติ</p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {defaultTableHeaders.map((label,i)=><label key={i} className="text-xs">จัดตำแหน่ง {label}
                              <select aria-label={`จัดตำแหน่งข้อมูล ช่องที่ ${i+1}`} value={block.tableBodyAligns?.[i] || (i>0 && i<5 ? "right" : "left")} onChange={e=>{const values=[...(block.tableBodyAligns || [])];values[i]=e.target.value as "left"|"center"|"right";setBlock({tableBodyAligns:values});}} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900">
                                <option value="left">ซ้าย</option><option value="center">กลาง</option><option value="right">ขวา</option>
                              </select>
                            </label>)}
                          </div>
                        </fieldset>
                        <fieldset className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                          <legend className="px-1 text-sm font-semibold">แถวสรุปด้านล่าง</legend>
                          <label className="block text-sm">ข้อความสรุป
                            <input value={block.tableTotalLabel ?? "รวมทั้งสิ้น"} onChange={e=>setBlock({tableTotalLabel:e.target.value})} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900" />
                          </label>
                          <label className="block text-sm">หมายเหตุแถวสรุป
                            <textarea value={block.tableTotalNote ?? ""} onChange={e=>setBlock({tableTotalNote:e.target.value})} rows={2} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900" />
                          </label>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {["ข้อความสรุป",...defaultTableHeaders.slice(1)].map((label,i)=><label key={i} className="text-xs">จัดตำแหน่ง {label}
                              <select aria-label={`จัดตำแหน่งแถวสรุป ช่องที่ ${i+1}`} value={block.tableTotalAligns?.[i] || (i>0 && i<5 ? "right" : "left")} onChange={e=>{const values=[...(block.tableTotalAligns || [])];values[i]=e.target.value as "left"|"center"|"right";setBlock({tableTotalAligns:values});}} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900">
                                <option value="left">ซ้าย</option><option value="center">กลาง</option><option value="right">ขวา</option>
                              </select>
                            </label>)}
                          </div>
                        </fieldset>
                      </div>
                    )}
                    {block?.type === "date" && (
                      <div className="mt-4 space-y-3">
                        <div>
                          <label className="mb-1 block text-sm font-medium">
                            ข้อความวันที่
                          </label>
                          <textarea
                            data-tour="report-editor-date"
                            value={
                              block.text ??
                              (block.dateMode === "manual"
                                ? block.manualDate || ""
                                : "วันที่ {วัน} เดือน {เดือน} พ.ศ. {ปี}")
                            }
                            onChange={(e) => setBlock({ text: e.target.value })}
                            style={editorStyle}
                            rows={3}
                            placeholder="พิมพ์รูปแบบวันที่เอง"
                            className="mt-2 w-full resize-y rounded-xl border border-slate-300 bg-white p-4 font-sarabun text-lg text-slate-900 placeholder:text-slate-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                          />
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">
                            ใช้ {"{วัน}"}, {"{เดือน}"}, {"{ปี}"}{" "}
                            แยกตำแหน่งได้ตามต้องการ หรือพิมพ์เองทั้งหมด
                          </p>
                        </div>
                        {/\{(?:วัน|เดือน|ปี|วันที่)\}/.test(
                          block.text ?? "วันที่ {วัน} เดือน {เดือน} พ.ศ. {ปี}",
                        ) && (
                          <div>
                            <label className="mb-1 block text-sm font-medium">
                              วันที่ที่จะแสดง
                            </label>
                            <select
                              value={
                                block.dateMode === "manual"
                                  ? "report"
                                  : block.dateMode || "report"
                              }
                              onChange={(e) =>
                                setBlock({
                                  dateMode: e.target
                                    .value as ReportBlock["dateMode"],
                                })
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900"
                            >
                              <option value="report">วันที่รายงาน</option>
                              <option value="today">วันนี้</option>
                              <option value="previous">
                                วันก่อนวันที่รายงาน
                              </option>
                              <option value="next">
                                วันถัดจากวันที่รายงาน
                              </option>
                            </select>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3 dark:border-slate-700 dark:bg-slate-900 sm:px-6">
                {block ? (
                  <button
                    type="button"
                    onClick={() => setBlock(null)}
                    className="rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                  >
                    ลบเนื้อหาในช่อง
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="min-w-28 rounded-xl bg-blue-700 px-5 py-2.5 font-semibold text-white hover:bg-blue-800"
                >
                  เสร็จสิ้น
                </button>
              </div>
            </div>
          </div></ModalPortal>
        )}
      </div>
    </div>
  );
}

