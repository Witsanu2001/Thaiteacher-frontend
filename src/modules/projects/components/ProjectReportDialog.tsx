import { lazy, Suspense, useState } from "react";
import { X, Download, Eye, Save } from "lucide-react";
import type { SchoolProject } from "../const/projectModel";
import { projectBudget } from "../const/projectModel";
import type { ProjectExpense } from "../../../config/services/projects.service";
import {
  buildProjectReport,
  budgetStatusFor,
  projectReportError,
  projectReportFileName,
  projectReportSections,
  recordedActivityExpense,
  type ProjectReportDetails,
} from "../const/projectReport";
import ModalPortal from "../../../shared/components/ModalPortal";
import ThaiDatePicker from "../../../shared/components/ThaiDatePicker";
import { DocumentSkeleton } from "../../../shared/components/LoadingSkeleton";
import { todayIso } from "../../../shared/funtion/fiscalYear";
import { scopedStorage } from "../../../shared/funtion/scopedStorage";
import ReportChoiceField from "./ReportChoiceField";
import ProjectAssessmentFields from "./ProjectAssessmentFields";
import ProjectPeriodFields from "./ProjectPeriodFields";
const Preview = lazy(
  () => import("../../report-form/components/WordPreviewModal"),
);
const input =
  "mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-slate-900 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white";
const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-40 dark:border-slate-700";
export default function ProjectReportDialog({
  project,
  school,
  provinceStorageKey,
  defaultProvince,
  choiceProjects=[],
  expenses,
  readOnly,
  onSave,
  onClose,
}: {
  project: SchoolProject;
  school: string;
  provinceStorageKey: string;
  defaultProvince?: string;
  choiceProjects?: SchoolProject[];
  expenses: ProjectExpense[];
  readOnly: boolean;
  onSave: (details: ProjectReportDetails) => Promise<void>;
  onClose: () => void;
}) {
  const [details, setDetails] = useState<ProjectReportDetails>(() => {
    let remembered:string|null=null;
    try{remembered=scopedStorage.getItem(provinceStorageKey);}catch{/* Storage may be unavailable. */}
    return ({
    ...project.report,
    province:project.report?.province??remembered??defaultProvince??"",
    reportDate: project.report?.reportDate || todayIso(),
  });});
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [preview, setPreview] = useState<Uint8Array>();
  const update = (next: Partial<ProjectReportDetails>) => {
    setDetails((current) => ({ ...current, ...next }));
    setNotice("");
  };
  type ChoiceKey="reporterPosition"|"director"|"nationalStrategy"|"goals"|"areaPolicy"|"reportDepartment"|"reportOwner";
  const choiceField=(key:ChoiceKey,label:string,multiline=false)=><ReportChoiceField key={key} label={label} values={details.choiceSelections?.[key]} value={details[key]??(key==="reportOwner"?project.owner:key==="reportDepartment"?project.department:"")} storageKey={`${provinceStorageKey}:choices:${key}`} options={choiceProjects.flatMap(item=>[...(item.report?.choiceSelections?.[key]??[item.report?.[key]||""]),key==="reportOwner"?item.owner:key==="reportDepartment"?item.department:""])} onChange={values=>update({[key]:values.join("\n"),choiceSelections:{...details.choiceSelections,[key]:values}})} multiline={multiline}/>;
  const sectionClass="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700";
  type NarrativeKey=(typeof projectReportSections)[number][0];
  const narrativeField=(key:NarrativeKey,label:string,hideLabel=false)=><label className="block text-sm"><span className={hideLabel?"sr-only":undefined}>{label}</span><textarea aria-label={label} maxLength={4000} rows={3} value={details[key]||""} onChange={event=>update({[key]:event.target.value})} className={input}/></label>;
  const narrativeStep=(key:NarrativeKey,label:string)=><fieldset disabled={busy||readOnly} className={sectionClass}><legend className="px-1 font-semibold">{label}</legend>{key==="strengths"&&<p className="text-sm">จุดเด่น{project.name} มีดังนี้</p>}{narrativeField(key,label,true)}</fieldset>;
  const planned = projectBudget(project),
    spent = expenses
      .filter((e) => e.id.startsWith(`pexp_${project.id}_`))
      .reduce((sum, e) => sum + e.amount, 0);
  const money = (value: number) =>
    value.toLocaleString("th-TH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  async function perform(action: "save" | "preview" | "download") {
    if (busy) return;
    const invalid = projectReportError(details);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (action === "save") {
        await onSave(details);
        setNotice("บันทึกรายงานแล้ว");
        return;
      }
      const bytes = await buildProjectReport(
        project,
        school,
        expenses,
        details,
      );
      if (action === "preview") {
        setPreview(bytes);
        return;
      }
      const url = URL.createObjectURL(
        new Blob([new Uint8Array(bytes).buffer], {
          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = projectReportFileName(project.name);
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "จัดทำรายงานไม่สำเร็จ กรุณาลองใหม่",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <ModalPortal>
      <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-3">
        <section
          role="dialog"
          aria-modal="true"
          aria-label="รายงานโครงการ"
          className="flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white dark:bg-slate-900"
        >
          <header className="flex items-start justify-between gap-3 border-b border-slate-200 p-5 dark:border-slate-700">
            <div>
              <h2 className="text-xl font-bold">รายงานโครงการ</h2>
              <p className="mt-1 break-words text-sm text-slate-500">
                {project.name}
              </p>
            </div>
            <button
              type="button"
              aria-label="ปิดรายงานโครงการ"
              disabled={busy}
              onClick={onClose}
            >
              <X size={22} />
            </button>
          </header>
          <div className="space-y-5 overflow-y-auto p-5">
            <div className="rounded-xl bg-blue-50 p-4 text-sm dark:bg-blue-950/40">
              <p>
                {school} · ปีงบประมาณ {project.fiscalYear} ·{" "}
                {project.department || "ยังไม่ระบุฝ่าย"}
              </p>
              <p className="mt-1">
                ผู้รับผิดชอบ {project.owner || "ยังไม่ระบุ"}
              </p>
              <p className="mt-1 font-semibold">
                วงเงินตามแผน {money(planned)} บาท · ใช้จริง {money(spent)} บาท ·
                คงเหลือ {money(planned - spent)} บาท
              </p>
            </div>

            <fieldset
              disabled={busy || readOnly}
              className="grid gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700 sm:grid-cols-2"
            >
              <legend className="px-1 font-semibold">
                ข้อมูลบันทึกข้อความ
              </legend>
              <div>
                <span className="text-sm">วันที่รายงาน</span>
                <div className="mt-1">
                  <ThaiDatePicker
                    fullWidth
                    value={details.reportDate || ""}
                    onChange={(reportDate) => update({ reportDate })}
                  />
                </div>
              </div>
              {(
                [
                  ["memoNumber", "เลขที่บันทึกข้อความ"],
                  ["province", "จังหวัด"],
                  ["reporterPosition", "ตำแหน่งผู้รายงาน"],
                  ["director", "ชื่อผู้อำนวยการ"],
                ] as const
              ).map(([key, label]) => key==="reporterPosition"||key==="director"?choiceField(key,label):(
                <label key={key} className="text-sm">
                  {label}
                  <input
                    aria-label={label}
                    maxLength={300}
                    value={details[key] || ""}
                    onChange={(e) => update({ [key]: e.target.value })}
                    onBlur={key==="province"?e=>{if(!readOnly){try{scopedStorage.setItem(provinceStorageKey,e.target.value.trim());}catch{/* The report still persists province when saved. */}}}:undefined}
                    className={input}
                  />
                </label>
              ))}
            </fieldset>

            <fieldset disabled={busy||readOnly} className={sectionClass} data-report-section="project-info"><legend className="px-1 font-semibold">ข้อมูลโครงการ</legend>
              {choiceField("nationalStrategy","สนองยุทธศาสตร์ชาติที่",true)}
              {choiceField("goals","เป้าประสงค์",true)}
              {choiceField("areaPolicy","สนองนโยบายของสำนักงานเขตพื้นที่",true)}
              {choiceField("reportDepartment","ฝ่ายผู้รับผิดชอบ")}
              {choiceField("reportOwner","ผู้รับผิดชอบโครงการ")}
              <label className="block text-sm">ลักษณะโครงการ<input aria-label="ลักษณะโครงการ" maxLength={300} value={details.projectType||""} onChange={event=>update({projectType:event.target.value})} className={input}/></label>
              <label className="block text-sm">งบประมาณทั้งสิ้น (บาท)<input aria-label="งบประมาณทั้งสิ้น (บาท)" readOnly value={money(planned)} className={input}/></label>
            </fieldset>
{narrativeStep("objectives","1. วัตถุประสงค์")}<fieldset disabled={busy||readOnly} className={sectionClass}><legend className="px-1 font-semibold">2. การดำเนินงาน</legend>              <div className="sm:col-span-2">

                <div className="mt-2 flex flex-wrap gap-4">
                  {(
                    [
                      ["completed", "ดำเนินการแล้วเสร็จ"],
                      ["in_progress", "กำลังดำเนินการ"],
                      ["not_started", "ยังไม่ดำเนินการ"],
                    ] as const
                  ).map(([value, label]) => (
                    <label
                      key={value}
                      className="flex items-center gap-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={details.status === value}
                        onChange={() =>
                          update({
                            status: details.status === value ? "" : value,
                          })
                        }
                        className="size-4 accent-blue-600"
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </div>
</fieldset>
            <fieldset
              disabled={busy || readOnly}
              className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700"
            >
              <legend className="px-1 font-semibold">
                3. ระยะเวลาดำเนินการ
              </legend>

              <ProjectPeriodFields value={details} fiscalYear={project.fiscalYear} onChange={update}/>
              <label className="block text-sm">
                เหตุผล (ไม่บังคับ)
                <textarea
                  aria-label="เหตุผลระยะเวลาดำเนินการ"
                  rows={2}
                  maxLength={2000}
                  value={details.scheduleReason ?? details.scheduleResult ?? ""}
                  onChange={(e) => update({ scheduleReason: e.target.value })}
                  className={input}
                />
              </label>
            </fieldset>
{narrativeStep("participants","4. บุคคลที่เกี่ยวข้อง")}{narrativeStep("implementationSteps","5. ขั้นตอนการดำเนินงาน")}            <fieldset
              disabled={busy || readOnly}
              className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700"
            >
              <legend className="px-1 font-semibold">6. งบประมาณ</legend>
              <p className="text-sm">
                1. งบประมาณที่จัดสรรตามแผน <strong>{money(planned)}</strong> บาท
              </p>
              <label className="block text-sm">
                2. งบประมาณที่ใช้จริง (บาท)
                <input
                  aria-label="งบประมาณที่ใช้จริง (บาท)"
                  type="number"
                  min={0}
                  step="0.01"
                  value={details.actualExpense ?? String(spent)}
                  onChange={(e) => {
                    const actualExpense = e.target.value;
                    update({
                      actualExpense,
                      budgetStatus:
                        actualExpense !== ""
                          ? budgetStatusFor(planned, Number(actualExpense))
                          : undefined,
                    });
                  }}
                  className={input}
                />
              </label>
              <p className="text-sm font-semibold">3. สรุปการใช้งบประมาณ (คำนวณอัตโนมัติ)</p>
              <div className="flex flex-wrap gap-4">
                {(
                  [
                    ["on_plan", "ตามแผน"],
                    ["under", "ต่ำกว่าแผน"],
                    ["over", "สูงกว่าแผน"],
                  ] as const
                ).map(([value, label]) => {
                  const actual =
                    details.actualExpense !== undefined &&
                    details.actualExpense !== ""
                      ? Number(details.actualExpense)
                      : spent;
                  const selected = budgetStatusFor(planned, actual);
                  return (
                    <label
                      key={value}
                      className="flex items-center gap-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        aria-label={`งบประมาณ ${label}`}
                        checked={selected === value}
                        disabled
                        className="size-4 accent-blue-600"
                      />
                      {label}
                      {value !== "on_plan" && selected === value && (
                        <span>{money(Math.abs(planned - actual))} บาท</span>
                      )}
                    </label>
                  );
                })}
              </div>
            </fieldset>
<fieldset disabled={busy||readOnly} className={sectionClass}><legend className="px-1 font-semibold">7. ตัวชี้วัดความสำเร็จของกิจกรรม (เป้าหมาย)</legend>{narrativeField("quantitativeIndicators","7.1 ตัวชี้วัดเชิงปริมาณ")}{narrativeField("qualitativeIndicators","7.2 ตัวชี้วัดเชิงคุณภาพ")}</fieldset>            <fieldset
              disabled={busy || readOnly}
              className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700"
            >
              <legend className="px-1 font-semibold">
                8. ผลการดำเนินงานรายกิจกรรม
              </legend>
              {project.activities.length ? (
                project.activities.map((activity) => {
                  const value = details.activityResults?.[activity.id] || {};
                  const recordedExpense = recordedActivityExpense(expenses, project.id, activity.id);
                  const set = (next: Partial<typeof value>) =>
                    update({
                      activityResults: {
                        ...details.activityResults,
                        [activity.id]: { ...value, ...next },
                      },
                    });
                  return (
                    <div
                      key={activity.id}
                      className="space-y-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800"
                    >
                      <h3 className="font-semibold">{activity.name}</h3>
                      <label className="block text-sm">
                        ตัวชี้วัดความสำเร็จ
                        <textarea
                          aria-label={`ตัวชี้วัด ${activity.name}`}
                          value={value.indicator || ""}
                          maxLength={2000}
                          onChange={(e) => set({ indicator: e.target.value })}
                          className={input}
                        />
                      </label>
                      <label className="block text-sm">
                        งบประมาณที่ใช้ดำเนินโครงการ (บาท)
                        <input
                          aria-label={`งบประมาณที่ใช้ดำเนินโครงการ (บาท) ${activity.name}`}
                          type="number"
                          min={0}
                          step="0.01"
                          value={recordedExpense ?? value.expense ?? ""}
                          readOnly={recordedExpense !== undefined}
                          onChange={(e) => set({ expense: e.target.value })}
                          className={input}
                        />
                      </label>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {(
                          [
                            ["achieved", "บรรลุเป้าหมาย (%)"],
                            ["notAchieved", "ไม่บรรลุเป้าหมาย (%)"],
                          ] as const
                        ).map(([key, label]) => (
                          <label key={key} className="text-sm">
                            {label}
                            <input
                              aria-label={`${label} ${activity.name}`}
                              type="number"
                              min={0}
                              max={100}
                              step="any"
                              value={value[key] || ""}
                              onChange={(e) => set({ [key]: e.target.value })}
                              className={input}
                            />
                          </label>
                        ))}
                      </div>
                      <label className="block text-sm">
                        หมายเหตุ
                        <input
                          aria-label={`หมายเหตุ ${activity.name}`}
                          maxLength={2000}
                          value={value.note || ""}
                          onChange={(e) => set({ note: e.target.value })}
                          className={input}
                        />
                      </label>
                    </div>
                  );
                })
              ) : (
                <p className="text-sm text-slate-500">
                  โครงการนี้ยังไม่มีกิจกรรม
                </p>
              )}
            </fieldset>
{narrativeStep("overallResult","9. สรุปผลการประเมินโดยรวม")}{narrativeStep("recommendations","10. ข้อเสนอแนะ")}{narrativeStep("strengths","11. จุดเด่น")}{narrativeStep("weaknesses","12. จุดด้อย")}
            <ProjectAssessmentFields title={`การประเมินผลโครงการตามแผนปฏิบัติการ ${school} ปีงบประมาณ ${project.fiscalYear}`} value={details.assessment} disabled={busy||readOnly} onChange={assessment=>update({assessment})}/>
            <p className="text-xs text-slate-500">
              การดาวน์โหลดใช้ข้อมูลที่กรอกขณะนี้
              กดบันทึกรายงานเพื่อเก็บไว้แก้ไขครั้งถัดไป
            </p>
          </div>
          <footer className="border-t border-slate-200 p-4 dark:border-slate-700">
            {error && (
              <p role="alert" className="mb-3 text-sm text-red-600">
                {error}
              </p>
            )}
            {notice && (
              <p role="status" className="mb-3 text-sm text-emerald-600">
                {notice}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                className={button}
                disabled={busy || readOnly}
                onClick={() => void perform("save")}
              >
                <Save size={17} />
                บันทึกรายงาน
              </button>
              <button
                type="button"
                className={button}
                disabled={busy}
                onClick={() => void perform("preview")}
              >
                <Eye size={17} />
                ดูตัวอย่าง
              </button>
              <button
                type="button"
                className={`${button} bg-blue-600 text-white`}
                disabled={busy}
                onClick={() => void perform("download")}
              >
                <Download size={17} />
                {busy ? "กำลังเตรียม…" : "ดาวน์โหลด Word"}
              </button>
            </div>
          </footer>
        </section>
      </div>
      {preview && (
        <Suspense fallback={<DocumentSkeleton label="กำลังเปิดรายงาน…" />}>
          <Preview
            bytes={preview}
            name={projectReportFileName(project.name)}
            readOnly={false}
            sourceNote="รายงานโครงการตามข้อมูลที่กรอก · ไม่รวมภาพกิจกรรม"
            onClose={() => setPreview(undefined)}
          />
        </Suspense>
      )}
    </ModalPortal>
  );
}



