import { useState } from "react";
import {
  DocxEditor,
  usePageSetup,
  useDocxEditor,
  useParagraphFormat,
} from "@docx-editor.dev/react";

const T = DocxEditor.Toolbar;
export default function WordRibbon({
  rulers,
  onRulersChange,
  readOnly,
}: {
  rulers: boolean;
  onRulersChange: (value: boolean) => void;
  readOnly: boolean;
}) {
  const [tab, setTab] = useState("home");
  const [setupOpen, setSetupOpen] = useState(false);
  const [paragraphOpen, setParagraphOpen] = useState(false);
  const paragraph = useParagraphFormat();
  const { isEnabled } = usePageSetup();
  const editor = useDocxEditor();
  const tabs = [
    { id: "home", label: "หน้าแรก" },
    { id: "insert", label: "แทรก" },
    { id: "layout", label: "เค้าโครง" },
    { id: "view", label: "มุมมอง" },
  ];
  return (
    <div className="word-ribbon">
      <div
        role="tablist"
        aria-label="เครื่องมือเอกสาร"
        className="flex gap-1 border-b border-slate-200 px-3"
      >
        {tabs.map((item, index) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`word-ribbon-${item.id}`}
            aria-controls="word-ribbon-panel"
            aria-selected={tab === item.id}
            tabIndex={tab === item.id ? 0 : -1}
            onClick={() => setTab(item.id)}
            onKeyDown={(event) => {
              const next =
                event.key === "ArrowRight"
                  ? (index + 1) % tabs.length
                  : event.key === "ArrowLeft"
                    ? (index + tabs.length - 1) % tabs.length
                    : event.key === "Home"
                      ? 0
                      : event.key === "End"
                        ? tabs.length - 1
                        : -1;
              if (next < 0) return;
              event.preventDefault();
              setTab(tabs[next].id);
              document.getElementById(`word-ribbon-${tabs[next].id}`)?.focus();
            }}
            className={`min-h-11 border-b-2 px-4 text-sm font-semibold ${tab === item.id ? "border-slate-700 text-slate-950" : "border-transparent text-slate-500 hover:bg-slate-100"}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div
        id="word-ribbon-panel"
        role="tabpanel"
        aria-labelledby={`word-ribbon-${tab}`}
        className="min-h-24 p-2"
      >
        {tab === "home" && (
          <T preset={false} overflow={false}>
            <div className="word-tool-group">
              <div>
                <T.Undo />
                <T.Redo />
              </div>
              <span>ประวัติ</span>
            </div>
            <div className="word-tool-group">
              <div>
                <T.FontFamily />
                <T.FontSize />
              </div>
              <div>
                <T.Bold />
                <T.Italic />
                <T.Underline />
                <T.Strike />
                <T.FontColor />
                <T.Highlight />
                <T.ClearFormatting />
              </div>
              <span>แบบอักษร</span>
            </div>
            <div className="word-tool-group">
              <div>
                <T.AlignLeft />
                <T.AlignCenter />
                <T.AlignRight />
                <T.AlignJustify />
              </div>
              <div>
                <T.BulletList />
                <T.NumberedList />
                <T.Outdent />
                <T.Indent />
                <T.LineSpacing />
                <button
                  type="button"
                  disabled={readOnly || !isEnabled}
                  title="แทรกระยะแท็บ ณ ตำแหน่งเคอร์เซอร์ ใช้แทน Ctrl+Tab เมื่อเบราว์เซอร์สงวนปุ่มลัดนี้ไว้"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() =>
                    editor?.exec({ type: "insertText", text: "\t" })
                  }
                  className="min-h-8 rounded border border-slate-300 bg-white px-2 text-xs text-slate-700 disabled:opacity-40"
                >
                  แทรก Tab ⇥
                </button>
              </div>
              <button
                type="button"
                disabled={readOnly || !paragraph.isEnabled}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => setParagraphOpen(true)}
                className="rounded px-2 py-1 text-xs text-slate-600 hover:bg-slate-200 disabled:opacity-40"
              >
                ตั้งค่าย่อหน้าและตำแหน่ง Tab ↗
              </button>
            </div>
            <div className="word-tool-group">
              <div>
                <T.TableMergeCells className="word-table-labeled">
                  <span>ผสานเซลล์</span>
                </T.TableMergeCells>
                <T.TableSplitCell className="word-table-labeled">
                  <span>แยกเซลล์</span>
                </T.TableSplitCell>
              </div>
              <span>ตาราง · เลือกเซลล์ที่ติดกัน</span>
            </div>
            <div className="word-tool-group">
              <div>
                <T.StylePicker />
              </div>
              <span>สไตล์</span>
            </div>
          </T>
        )}
        {tab === "insert" && (
          <T preset={false} overflow={false}>
            <div className="word-tool-group">
              <div>
                <T.TableInsert />
                <T.ImageInsert />
                <T.Link />
              </div>
              <span>ตาราง รูปภาพ และลิงก์</span>
            </div>
            <div className="word-tool-group">
              <div>
                <T.TableMergeCells />
                <T.TableSplitCell />
                <T.TableCellFill />
                <T.TableBorderTarget />
                <T.TableBorderColor />
                <T.TableBorderStyle />
                <T.TableBorderWidth />
              </div>
              <span>จัดรูปแบบตาราง · เลือกเซลล์ก่อนใช้งาน</span>
            </div>
          </T>
        )}
        {tab === "layout" && (
          <div className="flex flex-wrap items-center gap-4 p-2">
            <button
              type="button"
              disabled={!isEnabled || readOnly}
              onClick={() => setSetupOpen(true)}
              className="min-h-12 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold disabled:opacity-40"
            >
              ขนาดกระดาษ / แนวกระดาษ / ระยะขอบ
            </button>
            <p className="text-sm text-slate-500">
              ตั้งค่าหน้า A4 แนวตั้งหรือแนวนอน และระยะขอบเอกสาร
            </p>
          </div>
        )}
        {tab === "view" && (
          <div className="flex flex-wrap items-center gap-6 p-2">
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={rulers}
                onChange={(e) => onRulersChange(e.target.checked)}
              />{" "}
              แสดงไม้บรรทัด (เซนติเมตร)
            </label>
            <T preset={false}>
              <T.Zoom />
            </T>
          </div>
        )}
      </div>
      <DocxEditor.PageSetupDialog
        open={setupOpen}
        onClose={() => setSetupOpen(false)}
      />
      <DocxEditor.ParagraphDialog
        open={paragraphOpen}
        onClose={() => setParagraphOpen(false)}
      />
    </div>
  );
}
