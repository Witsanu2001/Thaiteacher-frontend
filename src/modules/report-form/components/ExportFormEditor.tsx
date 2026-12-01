import {
  receiptDateText,
  type ExportFormConfig,
  type ReceiptDateMode,
  type TableBorder,
  type TableFontSize,
  type TableRowSpacing,
} from "../../../shared/funtion/exportFormConfig";

type Props = {
  config: ExportFormConfig;
  school: string;
  reportDate: string;
  onUpdate: (patch: Partial<ExportFormConfig>) => void;
};
const fieldClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base dark:border-slate-700 dark:bg-slate-800";
export default function ExportFormEditor({
  config,
  school,
  reportDate,
  onUpdate,
}: Props) {
  const text = (
    key: keyof ExportFormConfig,
    label: string,
    placeholder = "พิมพ์ข้อมูล",
  ) => (
    <label key={key} className="grid gap-1 text-sm font-medium">
      {label}
      <input
        value={String(config[key])}
        onChange={(e) => onUpdate({ [key]: e.target.value })}
        className={fieldClass}
        placeholder={placeholder}
      />
    </label>
  );
  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 text-lg font-semibold">หัวรายงาน</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {text("schoolDisplayName", "ชื่อโรงเรียนบนรายงาน", school)}
          {text("reportTitle", "ชื่อรายงาน")}
        </div>
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-1 text-lg font-semibold">รูปแบบตาราง</h2>
        <p className="mb-4 text-sm text-slate-500">
          ใช้กับตัวอย่าง Excel และ PDF โดยยังแสดงทุกคอลัมน์ตามแบบรายงาน
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="grid gap-1 text-sm font-medium">
            ขนาดตัวอักษร
            <select
              value={config.tableFontSize}
              onChange={(e) =>
                onUpdate({ tableFontSize: e.target.value as TableFontSize })
              }
              className={fieldClass}
            >
              <option value="compact">เล็ก · 10 pt</option>
              <option value="standard">มาตรฐาน · 11 pt</option>
              <option value="large">ใหญ่ · 12 pt</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium">
            ความสูงแถว
            <select
              value={config.tableRowSpacing}
              onChange={(e) =>
                onUpdate({ tableRowSpacing: e.target.value as TableRowSpacing })
              }
              className={fieldClass}
            >
              <option value="compact">กระชับ</option>
              <option value="standard">โปร่ง</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium">
            เส้นตาราง
            <select
              value={config.tableBorder}
              onChange={(e) =>
                onUpdate({ tableBorder: e.target.value as TableBorder })
              }
              className={fieldClass}
            >
              <option value="thin">บาง</option>
              <option value="medium">ชัด</option>
            </select>
          </label>
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={config.shadeHeader}
            onChange={(e) => onUpdate({ shadeHeader: e.target.checked })}
          />{" "}
          เติมพื้นสีอ่อนที่หัวตาราง
        </label>
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 text-lg font-semibold">ผู้ลงนาม</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {text("makerName", "ชื่อผู้จัดทำรายงาน")}
          {text("makerPosition", "ตำแหน่งผู้จัดทำ")}
          {text("headName", "ชื่อหัวหน้าหน่วยงาน")}
          {text("headPosition", "ตำแหน่งหัวหน้าหน่วยงาน")}
          {text("receiptName", "ชื่อผู้รับเงิน")}
          {text("receiptPosition", "ตำแหน่งผู้รับเงิน")}
          {text("subheadName", "ชื่อหัวหน้าหน่วยงานย่อย")}
          {text("subheadPosition", "ตำแหน่งหัวหน้าหน่วยงานย่อย")}
          {config.committeeNames.map((name, index) => (
            <div
              key={index}
              className="grid gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700"
            >
              <label className="grid gap-1 text-sm font-medium">
                ชื่อกรรมการคนที่ {index + 1}
                <input
                  value={name}
                  onChange={(e) => {
                    const next = [...config.committeeNames] as [
                      string,
                      string,
                      string,
                    ];
                    next[index] = e.target.value;
                    onUpdate({ committeeNames: next });
                  }}
                  className={fieldClass}
                  placeholder="เว้นว่างเพื่อใช้เส้นลงชื่อ"
                />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                ตำแหน่ง / หน้าที่
                <input
                  value={config.committeePositions[index]}
                  onChange={(e) => {
                    const next = [...config.committeePositions] as [
                      string,
                      string,
                      string,
                    ];
                    next[index] = e.target.value;
                    onUpdate({ committeePositions: next });
                  }}
                  className={fieldClass}
                />
              </label>
            </div>
          ))}
        </div>
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 text-lg font-semibold">
          ข้อความและวันที่ท้ายรายงาน
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-medium sm:col-span-2">
            ข้อความรับรองของคณะกรรมการ
            <textarea
              value={config.committeeStatement}
              onChange={(e) => onUpdate({ committeeStatement: e.target.value })}
              rows={2}
              className={fieldClass}
            />
          </label>
          <label className="grid gap-1 text-sm font-medium sm:col-span-2">
            ข้อความรับมอบเงิน
            <textarea
              value={config.receiptStatement}
              onChange={(e) => onUpdate({ receiptStatement: e.target.value })}
              rows={2}
              className={fieldClass}
            />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            วันที่รับเงิน
            <select
              value={config.receiptDateMode}
              onChange={(e) =>
                onUpdate({ receiptDateMode: e.target.value as ReceiptDateMode })
              }
              className={fieldClass}
            >
              <option value="report">วันที่ในรายงาน</option>
              <option value="today">วันนี้</option>
              <option value="previous">วันก่อนหน้าจากวันนี้</option>
              <option value="next">วันถัดไปจากวันนี้</option>
              <option value="manual">พิมพ์เอง</option>
            </select>
          </label>
          <p className="self-end rounded-lg bg-blue-50 p-3 text-sm text-blue-800 dark:bg-blue-950 dark:text-blue-200">
            แสดง: {receiptDateText(config, reportDate) || "ยังไม่ได้กรอกวันที่"}
          </p>
          {config.receiptDateMode === "manual" &&
            text(
              "manualDate",
              "ข้อความวันที่ที่ต้องการแสดง",
              "เมื่อวันที่ 8 เดือน พฤศจิกายน พ.ศ. 2569",
            )}
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              checked={config.showDivider}
              onChange={(e) => onUpdate({ showDivider: e.target.checked })}
            />{" "}
            แสดงเส้นคั่นก่อนส่วนรับมอบเงิน
          </label>
        </div>
      </section>
    </div>
  );
}
