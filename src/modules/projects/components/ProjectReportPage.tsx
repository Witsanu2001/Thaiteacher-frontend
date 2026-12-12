import {useExportQuota,projectQuotaKind,ExportQuotaNotice} from "../../../shared/components/ExportQuota";
import ActivityPhotoFields from "./ActivityPhotoFields";
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, Download, Eye, Save } from "lucide-react";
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
export default function ProjectReportPage({
  project,
  tourTarget,
  school,
  provinceStorageKey,
  defaultProvince,
  choiceProjects=[],
  expenses,
  readOnly,
  onSave,
  onClose,
}: {
  tourTarget?:string;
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
  const quota=useExportQuota();
  const [details, setDetails] = useState<ProjectReportDetails>(() => {
    let remembered:string|null=null;
    try{remembered=scopedStorage.getItem(provinceStorageKey);}catch{/* Storage may be unavailable. */}
    let rememberedDirector:string|null=null;
    try{rememberedDirector=scopedStorage.getItem(`${provinceStorageKey}:director`);}catch{/* Report data remains available. */}
    const reporterPosition=project.report?.choiceSelections?.reporterPosition?.[0]??project.report?.reporterPosition?.split("\n")[0]??"";
    const director=project.report?.director??project.report?.choiceSelections?.director?.[0]??rememberedDirector??choiceProjects.find(item=>item.report?.director)?.report?.director??"";
    return ({
    ...project.report,
    reporterPosition,director,
    choiceSelections:{...project.report?.choiceSelections,reporterPosition:reporterPosition?[reporterPosition]:[],director:director?[director]:[]},
    province:project.report?.province??remembered??defaultProvince??"",
    reportDate: project.report?.reportDate || todayIso(),
  });});
  const [photosBusy,setPhotosBusy]=useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [preview, setPreview] = useState<Uint8Array>();
  const [savedDetails,setSavedDetails]=useState(()=>JSON.stringify(details));
  const dirty=JSON.stringify(details)!==savedDetails;
  const closeReport=()=>{if(!dirty||window.confirm("มีข้อมูลที่ยังไม่ได้บันทึก ต้องการออกจากรายงานหรือไม่?"))onClose();};
  useEffect(()=>{
    if(!dirty)return;
    const beforeUnload=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue="";};
    const leaveLink=(event:MouseEvent)=>{
      const link=(event.target as Element)?.closest?.("a[href]") as HTMLAnchorElement|null;
      if(!link||link.download||link.href===window.location.href||link.getAttribute("href")?.startsWith("#"))return;
      if(!window.confirm("มีข้อมูลที่ยังไม่ได้บันทึก ต้องการออกจากรายงานหรือไม่?")){event.preventDefault();event.stopImmediatePropagation();}
    };
    window.addEventListener("beforeunload",beforeUnload);document.addEventListener("click",leaveLink,true);
    return ()=>{window.removeEventListener("beforeunload",beforeUnload);document.removeEventListener("click",leaveLink,true);};
  },[dirty]);
  const reportBody=useRef<HTMLDivElement>(null);
  const reportFrame=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{
    const body=reportBody.current;if(!body||!tourTarget)return;
    const target=body.querySelector<HTMLElement>(`[data-tour="${tourTarget}"]`);
    if(target)body.scrollTo({top:body.scrollTop+target.getBoundingClientRect().top-body.getBoundingClientRect().top-16,behavior:"instant"});
  },[tourTarget]);
  useLayoutEffect(()=>{
    const fitHeight=()=>{const frame=reportFrame.current;if(frame)frame.style.height=`${Math.max(480,window.innerHeight-frame.getBoundingClientRect().top-20)}px`;};
    fitHeight();window.addEventListener("resize",fitHeight);
    return ()=>window.removeEventListener("resize",fitHeight);
  },[]);
  const reportTopics=["บันทึกข้อความ","ข้อมูลโครงการ","1. วัตถุประสงค์","2. การดำเนินงาน","3. ระยะเวลา","4. บุคคลที่เกี่ยวข้อง","5. ขั้นตอน","6. งบประมาณ","7. ตัวชี้วัด","8. ผลรายกิจกรรม","9. สรุปผล","10. ข้อเสนอแนะ","11. จุดเด่น","12. จุดด้อย","แบบประเมิน","ภาพกิจกรรม"];
  const jumpToTopic=(index:number)=>{
    const body=reportBody.current,target=body?.querySelectorAll<HTMLElement>(":scope > fieldset")[index];
    if(!body||!target)return;
    body.scrollTo({top:body.scrollTop+target.getBoundingClientRect().top-body.getBoundingClientRect().top-20,behavior:"smooth"});
    target.tabIndex=-1;target.focus({preventScroll:true});
  };
  const update = (next: Partial<ProjectReportDetails>) => {
    setDetails((current) => ({ ...current, ...next }));
  };
  type ChoiceKey="reporterPosition"|"director"|"nationalStrategy"|"goals"|"areaPolicy"|"reportDepartment"|"reportOwner";
  const choiceField=(key:ChoiceKey,label:string,multiline=false)=><ReportChoiceField key={key} label={label} inlineSelection={key==="reporterPosition"} values={details.choiceSelections?.[key]} value={details[key]??(key==="reportOwner"?project.owner:key==="reportDepartment"?project.department:"")} storageKey={`${provinceStorageKey}:choices:${key}`} options={choiceProjects.flatMap(item=>[...(item.report?.choiceSelections?.[key]??[item.report?.[key]||""]),key==="reportOwner"?item.owner:key==="reportDepartment"?item.department:""])} onChange={values=>{const selected=key==="reporterPosition"?values.slice(-1):values;update({[key]:selected.join("\n"),choiceSelections:{...details.choiceSelections,[key]:selected}});}} multiline={multiline}/>;
  const sectionClass="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700";
  type NarrativeKey=(typeof projectReportSections)[number][0];
  const narrativeField=(key:NarrativeKey,label:string,hideLabel=false)=><label className="block text-sm"><span className={hideLabel?"sr-only":undefined}>{label}</span><textarea aria-label={label} maxLength={4000} rows={3} value={details[key]||""} onChange={event=>update({[key]:event.target.value})} className={input}/></label>;
  const narrativeStep=(key:NarrativeKey,label:string)=><fieldset disabled={busy||photosBusy||readOnly} className={sectionClass}><legend className="px-1 font-semibold">{label}</legend>{key==="strengths"&&<p className="text-sm">จุดเด่น{project.name} มีดังนี้</p>}{narrativeField(key,label,true)}</fieldset>;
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
        setSavedDetails(JSON.stringify(details));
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
      await quota.consume("projectWord");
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
    <>
        <section
          ref={reportFrame}
          role="region"
          aria-label="รายงานโครงการ"
          className="flex h-[calc(100dvh-9rem)] min-h-[30rem] w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          <header className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-slate-200 p-4 dark:border-slate-700">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <button type="button" onClick={closeReport} disabled={busy||photosBusy} aria-label="กลับหน้าโครงการ" title="กลับหน้าโครงการ" className="grid size-11 shrink-0 place-items-center rounded-xl border border-slate-200 text-blue-600 hover:bg-blue-50 disabled:opacity-40 dark:border-slate-700 dark:text-blue-300 dark:hover:bg-slate-800"><ArrowLeft size={20}/></button>
              <h2 className="min-w-0 break-words pt-2 text-xl font-bold">รายงาน{project.name}</h2>
            </div>
            <div data-tour="project-report-export" className="flex flex-wrap gap-2">
              <button type="button" className={`${button} border-emerald-600 bg-emerald-600 text-white`} disabled={busy||photosBusy||readOnly} onClick={()=>void perform("save")}><Save size={17}/>บันทึกรายงาน</button>
              <button type="button" className={button} disabled={busy||photosBusy} onClick={()=>void perform("preview")}><Eye size={17}/>ดูตัวอย่าง</button>
              <button type="button" className={`${button} bg-blue-600 text-white`} disabled={busy||photosBusy} onClick={()=>void perform("download")}><Download size={17}/>{busy?"กำลังเตรียม…":"ดาวน์โหลด Word"}</button>
            </div>
            <div className="w-full"><ExportQuotaNotice kinds={["projectWord","projectPDF","projectPrint"]}/></div>
            {error&&<p role="alert" className="w-full text-sm text-red-600 dark:text-red-400">{error}</p>}
            {dirty&&<p className="w-full text-xs text-amber-700 dark:text-amber-300">มีข้อมูลที่ยังไม่ได้บันทึก</p>}
          </header>
          <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[14rem_minmax(0,1fr)] lg:grid-rows-1">
          <nav aria-label="หัวข้อรายงานโครงการ" className="min-h-0 border-b border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-950/30 lg:overflow-y-auto lg:border-b-0 lg:border-r">
            <div className="flex max-h-28 flex-wrap gap-2 overflow-y-auto lg:max-h-none lg:flex-col lg:overflow-visible">
              {reportTopics.map((topic,index)=><button key={topic} type="button" onClick={()=>jumpToTopic(index)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-700 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-500 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-blue-950">{topic}</button>)}
            </div>
          </nav>
          <div ref={reportBody} className="min-h-0 space-y-5 overflow-y-auto p-5">
            <fieldset data-tour="project-report-memo"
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
              ).map(([key, label]) => key==="reporterPosition"?choiceField(key,label):(
                <label key={key} className="text-sm">
                  {label}
                  <input
                    aria-label={label}
                    maxLength={300}
                    value={details[key] || ""}
                    onChange={(e) => update({ [key]: e.target.value,...(key==="director"?{choiceSelections:{...details.choiceSelections,director:e.target.value?[e.target.value]:[]}}:{}) })}
                    onBlur={key==="province"||key==="director"?e=>{if(!readOnly){try{scopedStorage.setItem(key==="director"?`${provinceStorageKey}:director`:provinceStorageKey,e.target.value.trim());}catch{/* The report also retains this value. */}}}:undefined}
                    className={input}
                  />
                </label>
              ))}
            </fieldset>

            <fieldset disabled={busy||photosBusy||readOnly} className={sectionClass} data-report-section="project-info"><legend className="px-1 font-semibold">ข้อมูลโครงการ</legend>
              {choiceField("nationalStrategy","สนองยุทธศาสตร์ชาติที่",true)}
              {choiceField("goals","เป้าประสงค์",true)}
              {choiceField("areaPolicy","สนองนโยบายของสำนักงานเขตพื้นที่",true)}
              {choiceField("reportDepartment","ฝ่ายผู้รับผิดชอบ")}
              {choiceField("reportOwner","ผู้รับผิดชอบโครงการ")}
              <label className="block text-sm">ลักษณะโครงการ<input aria-label="ลักษณะโครงการ" maxLength={300} value={details.projectType||""} onChange={event=>update({projectType:event.target.value})} className={input}/></label>
              <label className="block text-sm">งบประมาณทั้งสิ้น (บาท)<input aria-label="งบประมาณทั้งสิ้น (บาท)" readOnly value={money(planned)} className={input}/></label>
            </fieldset>
{narrativeStep("objectives","1. วัตถุประสงค์")}<fieldset disabled={busy||photosBusy||readOnly} className={sectionClass}><legend className="px-1 font-semibold">2. การดำเนินงาน</legend>              <div className="sm:col-span-2">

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
<fieldset disabled={busy||photosBusy||readOnly} className={sectionClass}><legend className="px-1 font-semibold">7. ตัวชี้วัดความสำเร็จของกิจกรรม (เป้าหมาย)</legend>{narrativeField("quantitativeIndicators","7.1 ตัวชี้วัดเชิงปริมาณ")}{narrativeField("qualitativeIndicators","7.2 ตัวชี้วัดเชิงคุณภาพ")}</fieldset>            <fieldset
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
            <ProjectAssessmentFields title={`การประเมินผลโครงการตามแผนปฏิบัติการ ${school} ปีงบประมาณ ${project.fiscalYear}`} value={details.assessment} disabled={busy||photosBusy||readOnly} onChange={assessment=>update({assessment})}/>
            <ActivityPhotoFields layouts={details.activityPhotoLayouts} onLayoutChange={(id,layout)=>update({activityPhotoLayouts:{...details.activityPhotoLayouts,[id]:layout}})} projectName={project.name} activities={project.activities} value={details.activityPhotos} disabled={busy||photosBusy||readOnly} onChange={activityPhotos=>update({activityPhotos})} onBusy={setPhotosBusy}/>
            <p className="text-xs text-slate-500">
              การดาวน์โหลดใช้ข้อมูลที่กรอกขณะนี้
              กดบันทึกรายงานเพื่อเก็บไว้แก้ไขครั้งถัดไป
            </p>
          </div>
          </div>
        </section>
      {preview && (
        <Suspense fallback={<DocumentSkeleton label="กำลังเปิดรายงาน…" />}>
          <Preview quotaKinds={["projectWord","projectPDF","projectPrint"]} beforeExport={format=>quota.consume(projectQuotaKind(format),format)}
            bytes={preview}
            name={projectReportFileName(project.name)}
            readOnly={false}
            sourceNote="รายงานโครงการพร้อมภาพกิจกรรมที่เลือก · 1 กิจกรรมต่อหน้าภาพ"
            onClose={() => setPreview(undefined)}
          />
        </Suspense>
      )}
    </>
  );
}



