import FinanceFormBuilder, {type FinanceFormItem} from "../../shared/components/FinanceFormBuilder";
import {formItems,mergeForm,importedForm,rowId} from "./const/financeFormAdapter";
import {writeAppState} from "../../config/services/app-state.service";
import NavigationIcon from "../../shared/components/NavigationIcon";
import {useExportQuota} from "../../shared/components/ExportQuota";
import MobileBottomNavigation from "../MobileDashboard/components/BottomNavigation";
import MobileDashboard from "../MobileDashboard/ThaiTeacherMobileDashboard";
import useMobileViewport from "../MobileDashboard/useMobileViewport";
import useMobileBudgetDrafts from "./const/useMobileBudgetDrafts";
import MobileBottomSheet from "../MobileDashboard/components/BottomSheet";
import BrandLogo from "../../shared/components/BrandLogo";
import HeaderActions from "../../shared/components/HeaderActions";
import {menuConfig} from "../../shared/menu";
import UserManualUrl from "../../assets/ThaiTeacher_Manual.pdf";
import {useActorDisplayName} from "../../shared/ActorDisplayNames";
import {budgetTransactionLink} from "./const/budgetTransactionLink";
import {isBudgetContentChange,latestAmountChange} from "./const/inlineBudgetHistory";
import {loadBudgetHistory,type BudgetHistoryEvent} from "../../config/services/budget-history.service";
import {restoreMissingOtherRows,type TemplateDraftRow} from "./const/reportTemplate";
import {ListSkeleton} from "../../shared/components/LoadingSkeleton";
import PageSkeleton from "../../shared/components/LoadingSkeleton";
import ModalPortal from "../../shared/components/ModalPortal";
/* eslint-disable react-hooks/set-state-in-effect */
import { useFeedbackState } from "../../shared/funtion/useFeedbackState";
import { useFinanceReadOnly } from "../../shared/FinanceAccess";
import { scopedStorage } from "../../shared/funtion/scopedStorage";
import {
  Fragment,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import axios from "axios";
import {
  getDailyReportSettings, saveDailyReportSettings,
  type DailyReportMode,
} from "../../config/services/daily-report-settings.service";
import type { User } from "firebase/auth";
import { Link, Outlet, useLocation } from "react-router-dom";
import {
  loadBudgetReports,
  deleteBudgetReport,
  deletedBudgetReportDates,
  saveBudgetReports,
} from "../../config/services/budget-reports.service";
import {
  loadDemoReports,
  saveDemoReports,
} from "../../features/auth/demoFinanceStore";
import {
  mergeBudgetReports,
  sameReportRows,
} from "../../shared/funtion/reportSync";
import {
  X,
  GraduationCap,
  FileText,
  Pencil,
  FileSpreadsheet,
  Wallet,
  Banknote,
  Landmark,
  Building2,
} from "lucide-react";
import { readDailyWorkbook } from "../../shared/funtion/readDailyWorkbook";
import ThaiDatePicker from "../../shared/components/ThaiDatePicker";
import { thaiDate } from "../../shared/funtion/thaiDate";
import DailyReportExport from "../exports/components/DailyReportExport";
import { FinancePageProvider } from "./components/FinancePageContext";
import Header from "../../shared/Header";
import AnimatedNumber from "../../shared/components/AnimatedNumber";
import {
  currentFiscalYear,
  firstDayOfFiscalYear,
  fiscalYearOf,
  todayIso as today,
} from "../../shared/funtion/fiscalYear";
import type {
  BalanceRow as Row,
  DailyReport as Report,
  FinanceSchool as School,
} from "../../shared/funtion/types";
import { money } from "../../shared/funtion/money";
import { pageFromPath } from "../../shared/menu";
import { budgetActivityTime } from "./const/budgetHistory";
const ReportPreviewChoice = lazy(
  () => import("../report-form/components/ReportPreviewChoice"),
);
const exampleRows: Row[] = [
  { name: "เงินงบประมาณ", level: 0 },
  { name: "เงินรายได้แผ่นดิน", level: 0 },
  { name: "เงินนอกงบประมาณ", level: 0, group: true },
  { name: "เงินอุดหนุนค่าใช้จ่ายรายหัว", level: 1 },
  { name: "เงินอุดหนุนปัจจัยพื้นฐานนักเรียนยากจน", level: 1 },
  { name: "เงินอุดหนุนเรียนฟรี 15 ปี", level: 1, group: true },
  { name: "ค่าอุปกรณ์การเรียน", level: 2 },
  { name: "ค่าเครื่องแบบนักเรียน", level: 2 },
  { name: "ค่าหนังสือแบบเรียน", level: 2 },
  { name: "ค่ากิจกรรมพัฒนาผู้เรียน", level: 2 },
  { name: "เงินอุดหนุนโครงการอาหารกลางวัน", level: 1 },
  { name: "เงินอุดหนุนกองทุนเพื่อโครงการอาหารกลางวันใน รร.", level: 1 },
  { name: "เงินดอกผลกองทุนเพื่อโครงการอาหารกลางวันใน รร.ประถม", level: 1 },
  { name: "เงินรายได้สถานศึกษา", level: 1 },
  { name: "เงินอุดหนุนสำหรับนักเรียนพิเศษเรียนรวม", level: 1 },
  { name: "เงิน กสศ. เพื่อโรงเรียน", level: 1 },
  { name: "เงินอื่นๆ", level: 0, group: true },
  { name: "เงินภาษี หัก ณ. ที่จ่าย", level: 1 },
  { name: "เงินประกันสัญญา", level: 1 },
].map((r) => ({ ...r, cash: 0, bank: 0, government: 0, note: "" }));
const tourRows: Row[] = exampleRows.map((row) => ({
  ...row,
  cash: row.name === "เงินรายได้สถานศึกษา" ? 4000 : 0,
  bank:
    row.name === "เงินอุดหนุนค่าใช้จ่ายรายหัว"
      ? 10000
      : row.name === "เงินอุดหนุนโครงการอาหารกลางวัน"
        ? 16000
        : 0,
}));
const input =
  "w-full rounded-lg border border-slate-300 bg-white p-3 text-base text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-white";
const reportSaveError = (error: unknown, fallback: string) =>
  axios.isAxiosError(error) && error.response?.status === 409
    ? "ข้อมูลวันที่นี้ถูกแก้จากอีกเครื่องแล้ว ระบบไม่บันทึกทับ กรุณาโหลดหน้าใหม่เพื่อตรวจยอดล่าสุด"
    : fallback;
const cacheSchools = (schools: School[]) => {
  try {
    scopedStorage.setItem("school-finances-v2", JSON.stringify(schools));
  } catch {
    /* Firestore remains the source of truth when browser storage is full. */
  }
};
export default function SchoolFinancePage({
  onMenu,
  dark,
  onToggleDark,
  onNavigate,
  initialSchoolName,
  user,
  viewAsUid,
  demo = false,
  onLogin,
  aiAllowed = false,
}: {
  onMenu: () => void;
  dark: boolean;
  onToggleDark: () => void;
  onNavigate: (page: string, incomeExpenseCategory?: string) => void;
  initialSchoolName: string;
  user?: User;
  viewAsUid?: string;
  demo?: boolean;
  onLogin?: () => void;
  aiAllowed?: boolean;
}) {
  const actorDisplayName=useActorDisplayName();
  const isMobile=useMobileViewport();
  const mobileUnsaved=useRef(false);
  const { pathname } = useLocation();
  const active = pageFromPath(pathname);
  const [projectCount, setProjectCount] = useState<number>();
  const readOnly = useFinanceReadOnly();
  const quota=useExportQuota();
  const [dailyReportMode, setDailyReportMode] =
    useState<DailyReportMode>("manual");
  const [needsDailySetup,setNeedsDailySetup]=useState(false);
  const [canManageDailySettings,setCanManageDailySettings]=useState(false);
  const [editingDailySetup,setEditingDailySetup]=useState(false);
  const [dailySetupChoice,setDailySetupChoice]=useState<DailyReportMode|''>('');
  const [dailySetupBusy,setDailySetupBusy]=useState(false);
  const [dailySetupError,setDailySetupError]=useState('');
  const dailySetupLock=useRef(false);
  useEffect(() => {
    if (!user || demo) return;
    let active = true;
    void getDailyReportSettings(user, viewAsUid)
      .then((value) => {
        if (active) {setDailyReportMode(value.mode);setCanManageDailySettings(value.canManage);setNeedsDailySetup(value.canManage&&!value.enabledFrom&&!(Date.parse(value.updatedAt||'')>0));}
      })
      .catch(() => {
        /* Reports remain usable if settings are unavailable. */
      });
    const changed = (event: Event) => {
      setNeedsDailySetup(false);
      setDailyReportMode(
        (event as CustomEvent<{ mode: DailyReportMode }>).detail.mode,
      );
    };
    window.addEventListener("daily-report-settings-changed", changed);
    return () => {
      active = false;
      window.removeEventListener("daily-report-settings-changed", changed);
    };
  }, [user, viewAsUid, demo]);
  const loadReports = useCallback(
    (fresh = false) => {
      if (demo) return Promise.resolve(loadDemoReports());
      if (!user)
        return Promise.reject(new Error("ต้องเข้าสู่ระบบก่อนอ่านรายงาน"));
      return loadBudgetReports(user, viewAsUid, fresh);
    },
    [demo, user, viewAsUid],
  );
  const saveReports = useCallback(
    (reports: Report[]) => {
      if (readOnly)
        return Promise.reject(
          new Error("แพ็กเกจหมดอายุ ดูข้อมูลได้อย่างเดียว"),
        );
      if (demo) return Promise.resolve(saveDemoReports(reports));
      if (!user)
        return Promise.reject(new Error("ต้องเข้าสู่ระบบก่อนบันทึกรายงาน"));
      return saveBudgetReports(user, reports, viewAsUid);
    },
    [demo, user, viewAsUid, readOnly],
  );
  const [schools, setSchools] = useState<School[]>(() => {
    try {
      const saved = JSON.parse(
        scopedStorage.getItem("school-finances-v2") || "[]",
      ) as School[];
      return saved.length ? saved : [{ name: initialSchoolName, reports: [] }];
    } catch {
      return [{ name: initialSchoolName, reports: [] }];
    }
  });
  const [schoolIndex, setSchoolIndex] = useState(0),
    [selectedFiscalYear, setSelectedFiscalYear] = useState(() => {
      const saved = Number(
        scopedStorage.getItem(
          `school-selected-fiscal-year:${schools[0]?.name || ""}`,
        ),
      );
      return saved >= 2500 && saved <= 2900
        ? saved
        : schools[0]?.reports.at(-1)?.date
          ? fiscalYearOf(schools[0].reports.at(-1)!.date)
          : currentFiscalYear();
    }),
    [openedFiscalYears, setOpenedFiscalYears] = useState<number[]>(() => {
      try {
        return JSON.parse(
          scopedStorage.getItem(
            `school-fiscal-years:${schools[0]?.name || ""}`,
          ) || "[]",
        );
      } catch {
        return [];
      }
    }),
    [date, setDate] = useState(""),
    [open, setOpen] = useState(false);
  useEffect(() => {
    if (dailyReportMode !== "automatic" || demo) return;
    let lastDay = today();
    if(!mobileUnsaved.current)setDate(lastDay);
    setSelectedFiscalYear(currentFiscalYear());
    let timer: ReturnType<typeof setTimeout>;
    const checkDay = () => {
      const day = today();
      if (day !== lastDay && !mobileUnsaved.current) {
        lastDay = day;
        setDate(day);
        setSelectedFiscalYear(currentFiscalYear());
        window.dispatchEvent(new Event("finance-report-changed"));
      }
      clearTimeout(timer);
      // Re-evaluate at the next Bangkok midnight; focus catches suspended tabs.
      const next = Date.parse(`${day}T00:00:00+07:00`) + 86400000 + 1000;
      timer = setTimeout(checkDay, Math.max(1000, next - Date.now()));
    };
    checkDay();
    window.addEventListener("focus", checkDay);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", checkDay);
    };
  }, [dailyReportMode, demo]);
  const historyCache=useRef(new Map<string,BudgetHistoryEvent[]>());
  const historyPending=useRef(new Map<string,Promise<BudgetHistoryEvent[]>>());
  const [historyLoadError,setHistoryLoadError]=useState(false);
  const [inlineHistory,setInlineHistory]=useState<{date:string;scope:string;events:BudgetHistoryEvent[]}>();
  const [formMode, setFormMode] = useState<"template" | "balance">("template");
  const [name, setName] = useState(""),
    [reportDate, setReportDate] = useState(today()),
    [rows, setRows] = useState<TemplateDraftRow[]>([]),
    [error, setError] = useFeedbackState("error");
  const [importMessage, setImportMessage] = useState("");
  const [pendingImport, setPendingImport] = useState<Awaited<
    ReturnType<typeof readDailyWorkbook>
  > | null>(null);
  const [importing, setImporting] = useState(false);
  const [reportLoading, setReportLoading] = useState(true);
  const [syncError, setSyncError] = useFeedbackState("error");
  const [savingReport, setSavingReport] = useState(false);
  const [tourActive, setTourActive] = useState(false);
  const [selectedDay, setSelectedDay] = useState("");
  const [carryOpen, setCarryOpen] = useState(false);
  const [carryError, setCarryError] = useFeedbackState("error");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewChoiceOpen, setPreviewChoiceOpen] = useState(false);
  useEffect(() => {
    setPreviewChoiceOpen(false);
  }, [pathname]);
  const [cellEdit, setCellEdit] = useState<{
    index: number;
    field: "cash" | "bank" | "government" | "note";
  } | null>(null);
  const [operation, setOperation] = useState<
    "add" | "subtract" | "set" | "transfer"
  >("add");
  const [amountInput, setAmountInput] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [cellError, setCellError] = useFeedbackState("error");
  useEffect(() => {
    const onTour = (event: Event) => {
      const detail = (event as CustomEvent<{ active: boolean }>).detail;
      setTourActive(Boolean(detail?.active));
      if (!detail?.active) {
        setCarryOpen(false);
        setCellEdit(null);
        setOpen(false);
        setPreviewOpen(false);
        setPreviewChoiceOpen(false);
      }
    };
    window.addEventListener("thaiteacher:tour-active", onTour);
    return () => window.removeEventListener("thaiteacher:tour-active", onTour);
  }, []);
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const remote = await loadReports();
        if (cancelled) return;
        const saved = JSON.parse(
          scopedStorage.getItem("school-finances-v2") || "[]",
        ) as School[];
        const current = saved.length
          ? saved
          : [{ name: initialSchoolName, reports: [] }];
        const index = Math.max(
          0,
          current.findIndex((item) => item.name === initialSchoolName),
        );
        const removed=user&&!demo?deletedBudgetReportDates(user,viewAsUid):new Set<string>();
        const local = current[index].reports.filter(report=>!removed.has(report.date)||remote.some(item=>item.date===report.date));
        const {
          reports: merged,
          localOnly,
          conflicts,
        } = mergeBudgetReports(local, remote);
        if (conflicts.length) {
          try {
            scopedStorage.setItem(
              `school-finances-conflict-backup:${initialSchoolName}:${Date.now()}`,
              JSON.stringify(conflicts),
            );
          } catch {
            /* A storage failure must not prevent loading server reports. */
          }
        }
        const next = current.map((item, i) =>
          i === index ? { ...item, reports: merged } : item,
        );
        cacheSchools(next);
        setSchools(next);
        setSchoolIndex(index);
        if (merged.length)
          setSelectedFiscalYear((year) =>
            merged.some((item) => fiscalYearOf(item.date) === year)
              ? year
              : fiscalYearOf(merged.at(-1)!.date),
          );
        if (localOnly.length && !readOnly) {
          try {
            await saveReports(localOnly);
          } catch {
            if (!cancelled)
              setSyncError(
                `มีรายงานในเครื่อง ${localOnly.length} วัน ที่ยังไม่อัปโหลด กรุณาลองโหลดหน้าใหม่เมื่อเชื่อมต่อได้`,
              );
          }
        }
      } catch {
        if (!cancelled)
          setSyncError(
            "เรียกรายงานจากระบบไม่สำเร็จ ข้อมูลในเครื่องยังแสดงได้ กรุณาโหลดหน้าใหม่เมื่อการเชื่อมต่อกลับมา",
          );
      } finally {
        if (!cancelled) setReportLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [initialSchoolName, loadReports, saveReports, readOnly, setSyncError]);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const updated = await loadReports(true);
        if (!active) return;
        setSchools((current) => {
          const next = current.map((item) =>
            item.name === initialSchoolName
              ? { ...item, reports: updated }
              : item,
          );
          cacheSchools(next);
          return next;
        });
      } catch {
        if (active)
          setSyncError(
            "อัปเดตรายงานหลังบันทึกสัญญาไม่สำเร็จ กรุณาโหลดหน้าใหม่",
          );
      }
    };
    window.addEventListener("finance-report-changed", refresh);
    return () => {
      active = false;
      window.removeEventListener("finance-report-changed", refresh);
    };
  }, [initialSchoolName, loadReports, setSyncError]);
  const school = schools[schoolIndex];
  useEffect(() => {
    if (school?.name)
      scopedStorage.setItem(
        `school-selected-fiscal-year:${school.name}`,
        String(selectedFiscalYear),
      );
  }, [school?.name, selectedFiscalYear]);
  const actualYearReports = (school?.reports || [])
    .filter((item) => fiscalYearOf(item.date) === selectedFiscalYear)
    .sort((a, b) => a.date.localeCompare(b.date));
  const tourReport: Report = {
    date:
      currentFiscalYear() === selectedFiscalYear
        ? today()
        : firstDayOfFiscalYear(selectedFiscalYear),
    rows: tourRows,
  };
  const yearReports =
    tourActive && actualYearReports.length === 0
      ? [tourReport]
      : actualYearReports;
  const fiscalYears = [
    ...new Set([
      selectedFiscalYear,
      ...openedFiscalYears,
      ...(school?.reports || []).map((item) => fiscalYearOf(item.date)),
    ]),
  ].sort((a, b) => b - a);
  const report = yearReports.find((r) => r.date === date) ?? yearReports.at(-1);
  const balanceOf = (r: Report) =>
    r.rows.reduce(
      (sum, row) =>
        sum + (row.group ? 0 : row.cash + row.bank + row.government),
      0,
    );
  const historyScope=`${user?.uid??"demo"}:${viewAsUid??"self"}`;
  const historyEnabled=pathname==="/finance/school-finance";
  const historyKey=report?JSON.stringify([historyScope,report.date,report.rows.map(row=>[row.name,row.group,row.lastActivity?.at,row.cash,row.bank,row.government,row.note])]):"";
  useEffect(()=>{
    if(!historyEnabled||!user||demo||!report)return;
    let active=true;
    if(!report.rows.some(row=>!row.group&&row.lastActivity)){setInlineHistory({date:report.date,scope:historyScope,events:[]});return;}
    setHistoryLoadError(false);
    const cached=historyCache.current.get(historyKey);
    if(cached){setInlineHistory({date:report.date,scope:historyScope,events:cached});return;}
    let pending=historyPending.current.get(historyKey);
    if(!pending){
      pending=(async()=>{
        const events:BudgetHistoryEvent[]=[];const cursors=new Set<string>();let cursor:string|undefined;
        do{
          const page=await loadBudgetHistory(user,report.date,"all",cursor,viewAsUid);
          events.push(...page.events);cursor=page.next;
          if(cursor&&cursors.has(cursor))break;
          if(cursor)cursors.add(cursor);
        }while(cursor);
        const unique=[...new Map(events.map(event=>[event.id,event])).values()].sort((a,b)=>Date.parse(b.activity.at)-Date.parse(a.activity.at));
        historyCache.current.set(historyKey,unique);return unique;
      })();
      historyPending.current.set(historyKey,pending);
      void pending.finally(()=>historyPending.current.delete(historyKey)).catch(()=>{});
    }
    void pending.then(events=>{if(active)setInlineHistory({date:report.date,scope:historyScope,events});}).catch(()=>{if(active)setHistoryLoadError(true);});
    return()=>{active=false;};
  },[user,demo,viewAsUid,historyScope,historyKey,historyEnabled]);
  const latestChange=(row:Row)=>{
    if(inlineHistory?.scope!==historyScope||inlineHistory.date!==report?.date)return undefined;
    for(const event of inlineHistory.events){
      const change=event.changes.find(item=>isBudgetContentChange(item)&&item.after?.name===row.name&&
        item.after.cash===row.cash&&item.after.bank===row.bank&&item.after.government===row.government&&
        (item.after.note??"")===(row.note??""));
      if(change?.before&&change.after)return {event,change};
    }
    return undefined;
  };
  const amountChange=(row:Row,field:"cash"|"bank"|"government")=>
    inlineHistory?.scope===historyScope&&inlineHistory.date===report?.date?latestAmountChange(row,field,inlineHistory.events):undefined;
  const wasEdited=(row:Row)=>!row.group&&!!latestChange(row);
  const previousReport = yearReports
    .filter((r) => report && r.date < report.date)
    .at(-1);
  const previousRow = (row: Row) =>
    previousReport?.rows.find(
      (r) => r.name === row.name && (r.level ?? 0) === (row.level ?? 0),
    ) ?? previousReport?.rows.find(r=>r.name===row.name);
  const movement = (
    row: Row,
    field: "cash" | "bank" | "government",
  ) => {
    if(row.group)return 0;
    const latest=amountChange(row,field);
    if(latest)return latest.delta;
    return previousReport?Math.round((row[field]-(previousRow(row)?.[field]??0))*100)/100:0;
  };
  const movementCount =
    report?.rows.filter(
      (row) =>
        !row.group &&
        (["cash", "bank", "government"] as const).some(
          (field) => movement(row, field) !== 0,
        ),
    ).length ?? 0;

  const openCell = (
    index: number,
    field: "cash" | "bank" | "government" | "note",
  ) => {
    if (mobileUnsaved.current) {setSyncError("กรุณาบันทึกหรือทิ้งร่างจากมือถือก่อนแก้ไขช่องอื่น");return;}
    if (readOnly || !report) return;
    setRows(report.rows.map((row) => ({ ...row })));
    setCellEdit({ index, field });
    setOperation("add");
    setAmountInput("");
    setNoteInput(report.rows[index].note ?? "");
    setCellError("");
  };
  const applyCell = async () => {
    if (!cellEdit || !school || !report) return;
    const current = report.rows[cellEdit.index];
    let replacement: Row;
    if (cellEdit.field === "note")
      replacement = { ...current, note: noteInput };
    else {
      const amount = Number(amountInput);
      if (amountInput.trim() === "" || !Number.isFinite(amount) || amount < 0) {
        setCellError("กรอกจำนวนเงินตั้งแต่ 0 ขึ้นไป");
        return;
      }
      const original = current[cellEdit.field];
      if (operation === "transfer" && cellEdit.field !== "government") {
        if (amount > original) {
          setCellError("จำนวนที่โอนต้องไม่เกินยอดเดิม");
          return;
        }
        const target = cellEdit.field === "cash" ? "bank" : "cash";
        replacement = {
          ...current,
          [cellEdit.field]: Math.round((original - amount) * 100) / 100,
          [target]: Math.round((current[target] + amount) * 100) / 100,
          note: noteInput,
        };
      } else {
        const result =
          operation === "add"
            ? original + amount
            : operation === "subtract"
              ? original - amount
              : amount;
        if (result < 0) {
          setCellError("ยอดใหม่ต้องไม่ติดลบ");
          return;
        }
        replacement = {
          ...current,
          [cellEdit.field]: Math.round((result + Number.EPSILON) * 100) / 100,
          note: noteInput,
        };
      }
    }
    const updatedRows = report.rows.map((row, index) =>
      index === cellEdit.index ? replacement : row,
    );
    const next = schools.map((item, index) =>
      index === schoolIndex
        ? {
            ...item,
            reports: item.reports.map((day) =>
              day.date === report.date ? { ...day, rows: updatedRows } : day,
            ),
          }
        : item,
    );
    try {
      setSavingReport(true);
      await saveReports([{ date: report.date, rows: updatedRows }]);
      cacheSchools(next);
      setSchools(next);
      setRows(updatedRows);
      setCellEdit(null);
    } catch (error) {
      setCellError(
        reportSaveError(
          error,
          "บันทึกขึ้นระบบไม่ได้ กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่",
        ),
      );
    } finally {
      setSavingReport(false);
    }
  };
  const restoreOtherRows=async()=>{
    if(!report||readOnly||savingReport)return;
    const restored=restoreMissingOtherRows(report.rows);
    if(sameReportRows(restored,report.rows))return;
    setSavingReport(true);
    try{
      await saveReports([{date:report.date,rows:restored}]);
      const next=schools.map((item,index)=>index===schoolIndex?{...item,reports:item.reports.map(day=>day.date===report.date?{...day,rows:restored}:day)}:item);
      cacheSchools(next);setSchools(next);
    }catch(error){setSyncError(reportSaveError(error,"คืนรายการไม่สำเร็จ กรุณาลองใหม่"));}
    finally{setSavingReport(false);}
  };
  const carryTarget =
    selectedDay ||
    (currentFiscalYear() === selectedFiscalYear
      ? today()
      : firstDayOfFiscalYear(selectedFiscalYear));
  const carrySource = (
    tourActive && !school?.reports.length ? [tourReport] : school?.reports || []
  )
    .filter((r) => r.date < carryTarget)
    .at(-1);
  const carryExists = school?.reports.some((r) => r.date === carryTarget);
  const openCarryForward = () => {
    if (readOnly) return;
    setSelectedDay(
      currentFiscalYear() === selectedFiscalYear
        ? today()
        : firstDayOfFiscalYear(selectedFiscalYear),
    );
    setCarryError("");
    setCarryOpen(true);
  };
  const confirmCarryForward = async () => {
    if (readOnly || !school || !carryTarget || carryExists || savingReport || dailySetupLock.current) return;
    const setupRequired = !demo && !viewAsUid && canManageDailySettings && (needsDailySetup || editingDailySetup);
    if (setupRequired && (!user || !dailySetupChoice)) return;
    dailySetupLock.current = true;
    let template: Row[] | null = null;
    try {
      template = JSON.parse(
        scopedStorage.getItem(`school-finance-template:${school.name}`) ||
          "null",
      );
    } catch {
      /* use standard headings */
    }
    const startingRows = carrySource?.rows ?? restoreMissingOtherRows(template ?? exampleRows);
    const newRows = startingRows.map((row) =>
      carrySource
        ? { ...row, note: "" }
        : { ...row, cash: 0, bank: 0, government: 0, note: "" },
    );
    const next = schools.map((item, index) =>
      index === schoolIndex
        ? {
            ...item,
            reports: [
              ...item.reports,
              { date: carryTarget, rows: newRows },
            ].sort((a, b) => a.date.localeCompare(b.date)),
          }
        : item,
    );
    try {
      setSavingReport(true);
      if (setupRequired && user && dailySetupChoice) {
        setDailySetupBusy(true);
        setDailySetupError('');
        try {
          await saveDailyReportSettings(user, dailySetupChoice, viewAsUid);
          setDailyReportMode(dailySetupChoice);
          setNeedsDailySetup(false);
          setEditingDailySetup(false);
        } catch {
          setDailySetupError('บันทึกการตั้งค่าไม่สำเร็จ กรุณาลองใหม่');
          return;
        }
      }
      await saveReports([{ date: carryTarget, rows: newRows }]);
      cacheSchools(next);
      setSchools(next);
      setDate(carryTarget);
      setSelectedFiscalYear(fiscalYearOf(carryTarget));
      setCarryOpen(false);
    } catch (error) {
      setCarryError(
        reportSaveError(
          error,
          "บันทึกยอดยกมาขึ้นระบบไม่ได้ กรุณาตรวจสอบการเชื่อมต่อ",
        ),
      );
    } finally {
      setSavingReport(false);
      setDailySetupBusy(false);
      dailySetupLock.current = false;
    }
  };
  const [importSheetIndex,setImportSheetIndex]=useState(0);
  const importWorkbook = async (file: File) => {
    setImportMessage("กำลังอ่านไฟล์ Excel…");
    try {
      const imported = await readDailyWorkbook(file,{reportDate});
      setImportSheetIndex(0);
      setPendingImport(imported);
      setImportMessage("");
    } catch (error) {
      setPendingImport(null);
      setImportMessage(
        error instanceof Error ? error.message : "อ่านไฟล์ Excel ไม่สำเร็จ",
      );
    }
  };
  const confirmImport = async () => {
    if (!pendingImport || importing) return;
    setImporting(true);
    setImportMessage("กำลังบันทึกข้อมูลจาก Excel…");
    try {
      const selected=pendingImport.reports[importSheetIndex];
      if(!selected)throw new Error("กรุณาเลือกชีตที่ต้องการนำเข้า");
      const imported={...pendingImport,reports:[{date:reportDate,rows:selected.rows}]};
      const schoolName = initialSchoolName;
      const index = schools.findIndex((s) => s.name === schoolName);
      const existing =
        index >= 0
          ? schools[index]
          : { name: schoolName, reports: [] as Report[] };
      const dates = new Set(imported.reports.map((r) => r.date));
      const updated: School = {
        ...existing,
        reports: [
          ...existing.reports.filter((r) => !dates.has(r.date)),
          ...imported.reports,
        ].sort((a, b) => a.date.localeCompare(b.date)),
      };
      const next =
        index >= 0
          ? schools.map((s, i) => (i === index ? updated : s))
          : [...schools, updated];
      await saveReports(imported.reports);
      const savedReports = await loadReports();
      const savedByDate = new Map(
        savedReports.map((item) => [item.date, item]),
      );
      if (
        imported.reports.some((item) => {
          const saved = savedByDate.get(item.date);
          return !saved || !sameReportRows(item.rows, saved.rows);
        })
      )
        throw new Error(
          "ระบบยังอ่านข้อมูลที่นำเข้ากลับมาไม่ครบ กรุณาลองโหลดหน้าใหม่ก่อนนำเข้าซ้ำ",
        );
      cacheSchools(next);
      setSchools(next);
      setSchoolIndex(index >= 0 ? index : next.length - 1);
      setDate(imported.reports.at(-1)!.date);
      setSelectedFiscalYear(fiscalYearOf(imported.reports.at(-1)!.date));
      setOpen(false);
      setPendingImport(null);
      setImportMessage(
        `บันทึกและตรวจสอบรายงาน ${imported.reports.length} วันบนระบบแล้ว${imported.skipped.length ? ` · ข้าม ${imported.skipped.length} ชีตที่ไม่ตรงรูปแบบ` : ""}`,
      );
    } catch (error) {
      setImportMessage(
        reportSaveError(
          error,
          error instanceof Error ? error.message : "นำเข้า Excel ไม่สำเร็จ",
        ),
      );
    } finally {
      setImporting(false);
    }
  };
  const totals = (report?.rows ?? []).reduce(
    (sum, r) => ({
      cash: sum.cash + (r.group ? 0 : r.cash),
      bank: sum.bank + (r.group ? 0 : r.bank),
      government: sum.government + (r.group ? 0 : r.government),
    }),
    { cash: 0, bank: 0, government: 0 },
  );
  const mobileDraft = useMobileBudgetDrafts({report,readOnly,save:async(updatedRows)=>{
    if(!report||!school||savingReport)throw new Error('กำลังบันทึก กรุณารอสักครู่');
    setSavingReport(true);
    try {
      await saveReports([{date:report.date,rows:updatedRows}]);
      const next=schools.map((item,index)=>index===schoolIndex?{...item,reports:item.reports.map(day=>day.date===report.date?{...day,rows:updatedRows}:day)}:item);
      cacheSchools(next);setSchools(next);setRows(updatedRows);
    } catch(e){throw new Error(reportSaveError(e,'บันทึกขึ้นระบบไม่ได้ ร่างยังอยู่ กรุณาตรวจการเชื่อมต่อแล้วลองใหม่'),{cause:e})}
    finally{setSavingReport(false)}
  }});
  useEffect(()=>{mobileUnsaved.current=mobileDraft.dirty||mobileDraft.saving},[mobileDraft.dirty,mobileDraft.saving]);
  const mobileOverview=isMobile&&active==='ภาพรวมงบประมาณ';
  useEffect(()=>{if(isMobile)document.documentElement.dataset.mobileFinance='true';else delete document.documentElement.dataset.mobileFinance;return()=>{delete document.documentElement.dataset.mobileFinance}},[isMobile]);
  const [mobileMenuOpen,setMobileMenuOpen]=useState(false);
  const [mobileNewYear,setMobileNewYear]=useState<{year:string;carry:boolean;busy:boolean;error?:string}>();
  const [mobileHistory,setMobileHistory]=useState<{title:string;events:BudgetHistoryEvent[];loading:boolean;error?:string;next?:string;index:number}>();
  const mobileHistoryRequest=useRef(0);
  const showMobileHistory=async(index:number,cursor?:string)=>{
    if(!report)return;
    const request=++mobileHistoryRequest.current;
    setMobileHistory(previous=>({title:report.rows[index].name,events:cursor?previous?.events??[]:[],loading:true,index}));
    if(!user||demo){setMobileHistory({title:report.rows[index].name,events:[],loading:false,index});return}
    try{const value=await loadBudgetHistory(user,report.date,index,cursor,viewAsUid);if(request!==mobileHistoryRequest.current)return;setMobileHistory(previous=>({title:report.rows[index].name,events:[...(cursor?previous?.events??[]:[]),...value.events],loading:false,next:value.next,index}))}
    catch{if(request===mobileHistoryRequest.current)setMobileHistory({title:report.rows[index].name,events:[],loading:false,error:'โหลดประวัติไม่สำเร็จ กรุณาลองใหม่',index})}
  };
  const mobileNavigate=(id:string)=>{
    if(!mobileDraft.canSwitch())return;
    if(id==='new-year'){setMobileNewYear({year:String(selectedFiscalYear+1),carry:true,busy:false});return}
    if(id==='manual-pdf'){window.open(UserManualUrl,'_blank','noopener,noreferrer');return}
    const events:Record<string,string>={'tour':'thaiteacher:start-tour','legal':'thaiteacher:open-legal','preferences':'thaiteacher:notification-settings','sign-out':'thaiteacher:request-sign-out'};
    if(events[id]){window.dispatchEvent(new Event(events[id]));return}
    if(id==='login'){onLogin?.();return}
    onNavigate(id);
  };
  const begin = (mode: "template" | "balance" = "template", fresh = false) => {
    if(!mobileDraft.canSwitch())return;
    setFormMode(mode);
    setName(initialSchoolName);
    setPendingImport(null);
    setImportMessage("");
    let template: Row[] | undefined;
    try {
      template = JSON.parse(
        scopedStorage.getItem(`school-finance-template:${school?.name}`) ||
          "null",
      );
    } catch {
      /* use report headings */
    }
    const source = fresh
      ? exampleRows
      : mode==="template"&&report?.rows.length
        ? report.rows
      : template?.length
        ? template
        : report?.rows?.length
          ? report.rows
          : exampleRows;
    setRows(
      restoreMissingOtherRows(source).map((r,index) => ({ ...r, id:rowId(r,index), sourceIndex:mode==="template"&&report?report.rows.findIndex(row=>row.name===r.name):undefined, cash: 0, bank: 0, government: 0, note: "" })),
    );
    setReportDate(
      currentFiscalYear() === selectedFiscalYear
        ? today()
        : firstDayOfFiscalYear(selectedFiscalYear),
    );
    setError("");
    if (!readOnly) setOpen(true);
  };
  useEffect(() => {
    const showStep = (event: Event) => {
      const detail = (event as CustomEvent<{ path: string; target?: string }>)
        .detail;
      if (detail?.path !== "/finance/school-finance") return;
      setCarryOpen(false);
      setCellEdit(null);
      setOpen(false);
      setPreviewOpen(false);
      if (detail.target === "add-day") openCarryForward();
      if (detail.target === "balance-cell" && report) {
        openCell(3, "bank");
        setOperation("subtract");
        setAmountInput("1200");
        setNoteInput("ซื้ออุปกรณ์การเรียน");
      }
      if (detail.target === "edit-form") begin("template");
    };
    window.addEventListener("thaiteacher:tour-step", showStep);
    return () => window.removeEventListener("thaiteacher:tour-step", showStep);
  });
  const saveStructure = async (items:FinanceFormItem[]) => {
    if(readOnly || savingReport || !school || (!user&&!demo))throw new Error('ไม่สามารถบันทึกแบบฟอร์มได้');
    const original=report?.rows??rows;
    const updatedRows=mergeForm(original,items);
    setSavingReport(true);
    try {
      if(report){
        await saveReports([{date:report.date,rows:updatedRows,structureOnly:true}]);
        const next=schools.map((item,index)=>index===schoolIndex?{...item,reports:item.reports.map(day=>day.date===report.date?{...day,rows:updatedRows}:day)}:item);
        cacheSchools(next);setSchools(next);
      }
      const key=`school-finance-template:${school.name}`;
      const value=JSON.stringify(updatedRows.map(row=>({id:row.id,name:row.name,level:row.level,group:row.group,cash:0,bank:0,government:0,note:''})));
      if(user&&!demo)await writeAppState(user,key,value,viewAsUid);
      scopedStorage.setItem(key,value);
      setOpen(false);
    } finally {setSavingReport(false);}
  };
  const importStructure = async (file:File) => {
    const imported=await readDailyWorkbook(file,{reportDate});
    const sheets=imported.reports.map((sheet,index)=>({name:sheet.sourceSheet||`ชีต ${index+1}`,items:importedForm(sheet.rows,report?.rows??rows,()=>crypto.randomUUID())}));
    if(!sheets.length)throw new Error('ไม่พบตารางต้นแบบในไฟล์ Excel');
    return sheets.length===1?sheets[0].items:{sheets};
  };
  const save = async () => {
    if(savingReport)return;
    if (!name.trim() || !rows.length || rows.some((r) => !r.name.trim())) {
      setError("กรอกชื่อโรงเรียนและชื่อประเภทเงินให้ครบ");
      return;
    }
    const i = schools.findIndex((s) => s.name === name.trim());
    const existing = i >= 0 ? schools[i] : { name: name.trim(), reports: [] };
    const updated = {
      ...existing,
      reports: [
        ...existing.reports.filter((r) => r.date !== reportDate),
        {
          date: reportDate,
          rows: rows.map((r) => ({ ...r, name: r.name.trim() })),
        },
      ].sort((a, b) => a.date.localeCompare(b.date)),
    };
    const next =
      i >= 0
        ? schools.map((s, index) => (index === i ? updated : s))
        : [...schools, updated];
    try {
      setSavingReport(true);
      await saveReports([
        updated.reports.find((item) => item.date === reportDate)!,
      ]);
      cacheSchools(next);
      setSchools(next);
      setSchoolIndex(i >= 0 ? i : next.length - 1);
      setDate(reportDate);
      setSelectedFiscalYear(fiscalYearOf(reportDate));
      setOpen(false);
    } catch (error) {
      setError(
        reportSaveError(
          error,
          "บันทึกขึ้นระบบไม่ได้ กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่",
        ),
      );
    } finally {
      setSavingReport(false);
    }
  };
  const createFiscalYear = async (
    year: number,
    carryBalance: boolean,
  ): Promise<string | undefined> => {
    if(!mobileDraft.canSwitch())return "กรุณาบันทึกการแก้ไขก่อนเปิดปีงบประมาณใหม่";
    if(!Number.isInteger(year)||year<2500||year>2900)return "กรอกปีงบประมาณ พ.ศ. ให้ถูกต้อง";
    if (!school) return "กรุณาสร้างข้อมูลโรงเรียนก่อน";
    const firstDate = firstDayOfFiscalYear(year);
    const prior = school.reports.filter((item) => item.date < firstDate).at(-1);
    const nextYears = [...new Set([...openedFiscalYears, year])].sort(
      (a, b) => b - a,
    );
    try {
      if (carryBalance) {
        const source =
          prior?.rows ||
          (() => {
            try {
              return JSON.parse(
                scopedStorage.getItem(
                  `school-finance-template:${school.name}`,
                ) || "null",
              ) as Row[] | null;
            } catch {
              return null;
            }
          })() ||
          exampleRows;
        const newReport: Report = {
          date: firstDate,
          rows: source.map((row) => ({
            ...row,
            cash: prior ? row.cash : 0,
            bank: prior ? row.bank : 0,
            government: prior ? row.government : 0,
            note: "",
          })),
        };
        await saveReports([newReport]);
        const next = schools.map((item, index) =>
          index === schoolIndex
            ? {
                ...item,
                reports: [...item.reports, newReport].sort((a, b) =>
                  a.date.localeCompare(b.date),
                ),
              }
            : item,
        );
        cacheSchools(next);
        setSchools(next);
      }
      scopedStorage.setItem(
        `school-fiscal-years:${school.name}`,
        JSON.stringify(nextYears),
      );
      setOpenedFiscalYears(nextYears);
      setSelectedFiscalYear(year);
      setDate(carryBalance ? firstDate : "");
      return undefined;
    } catch (error) {
      return reportSaveError(
        error,
        "เปิดปีงบประมาณไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อระบบ",
      );
    }
  };
  const mobileNavItems=[{id:'new-year',label:'เปิดปีงบประมาณใหม่'},...new Map(menuConfig.filter(item=>(item.role==='teacher'||Boolean(viewAsUid))&&(aiAllowed||item.label!=='ผู้ช่วย AI')&&item.label!=='วันที่รายงาน'&&(item.label!=='สมาชิกโรงเรียน'||(!quota.free&&!demo&&!viewAsUid))).map(item=>[item.label,{id:item.label,label:item.label}])).values(),{id:'manual-pdf',label:'คู่มือการใช้งาน (PDF)'},{id:'tour',label:'สอนการใช้งาน'},{id:'preferences',label:'ตั้งค่าการแจ้งเตือน'},{id:'legal',label:'คุกกี้และข้อตกลง'},{id:demo?'login':'sign-out',label:demo?'เข้าสู่ระบบ':'ออกจากระบบ'}];
  const mobilePrimaryIds=['ภาพรวมงบประมาณ','รายรับ–รายจ่าย','โครงการ'];
  const mobileView=<>
    <MobileDashboard schoolName={school?.name??initialSchoolName} fiscalYear={String(selectedFiscalYear)} fiscalYears={fiscalYears.map(String)} date={report?.date??date??today()}
      balance={{...totals,total:totals.cash+totals.bank+totals.government}} movementCount={movementCount}
      rows={(report?.rows??[]).map((row,index)=>({...row,id:String(index),group:undefined,headingOnly:row.group,editable:!readOnly}))}
      drafts={mobileDraft.drafts} draftCount={Object.keys(mobileDraft.drafts).length} onDiscard={mobileDraft.discard} loading={reportLoading} savingId={savingReport?'report':undefined} error={mobileDraft.error||syncError} saveLabel="บันทึกการแก้ไขทั้งหมด"
      theme={dark?'dark':'light'} logo={<BrandLogo className="ttm-real-logo"/>}
      headerActions={<div className="ttm-header-actions"><HeaderActions aiAllowed={aiAllowed} demo={demo} dark={dark} onToggleDark={onToggleDark}/></div>}
      activeNav="ภาพรวมงบประมาณ" primaryNavIds={['ภาพรวมงบประมาณ','รายรับ–รายจ่าย','โครงการ']}
      navItems={mobileNavItems} hideNavigation={true} onOpenMenu={()=>setMobileMenuOpen(true)}
      onYearChange={year=>{if(mobileDraft.canSwitch()){setSelectedFiscalYear(Number(year));setDate('')}}}
      onDateChange={day=>{if(mobileDraft.canSwitch()){if(school?.reports.some(item=>item.date===day)){setSelectedFiscalYear(fiscalYearOf(day));setDate(day)}else{if(!readOnly){setSelectedDay(day);setCarryError('');setCarryOpen(true)}}}}}
      onEditAmount={(id,field)=>{if(mobileDraft.canSwitch())openCell(Number(id),field)}}
      onDraftChange={mobileDraft.change} onSaveRow={()=>void mobileDraft.commit()} onHistory={id=>void showMobileHistory(Number(id))}
      automaticDays={dailyReportMode==='automatic'} onAddDay={()=>{if(mobileDraft.canSwitch())openCarryForward()}} onManageDates={()=>mobileNavigate('วันที่รายงาน')} onEditForm={()=>{if(mobileDraft.canSwitch())begin('template')}} onAutoDateSettings={()=>mobileNavigate('ตั้งค่าการใช้งาน')}
      onPreview={()=>{if(mobileDraft.canSwitch()&&report)setPreviewChoiceOpen(true)}} onNavigate={mobileNavigate} onNotifications={()=>onNavigate('โปรไฟล์บัญชี')}
      onThemeToggle={onToggleDark} onAI={aiAllowed?()=>mobileNavigate('ผู้ช่วย AI'):undefined}/>
    {!report&&!reportLoading&&<div className="ttm-empty-action"><p>ยังไม่มีรายงานในปีงบประมาณนี้</p><button type="button" disabled={readOnly} onClick={()=>begin('balance',true)}>เริ่มต้นรายงาน</button></div>}
  </>;
  return (
    <div
      className={`${isMobile?"ttm-has-bottom-nav":""} flex min-h-0 flex-col overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50/30 to-cyan-50/40 text-slate-800 dark:from-slate-950 dark:via-slate-950 dark:to-blue-950/20 dark:text-slate-100 print:h-auto print:overflow-visible print:bg-white print:text-black h-dvh`}
    >
      {!mobileOverview&&<Header
        demo={demo}
        onLogin={onLogin}
        aiAllowed={aiAllowed}
        active={active}
        subtitle={pathname.endsWith('/projects') && projectCount !== undefined ? `${projectCount} โครงการ` : undefined}
        schoolName={school?.name}
        onMenu={isMobile?()=>setMobileMenuOpen(true):onMenu}
        dark={dark}
        onToggleDark={onToggleDark}
        fiscalYear={selectedFiscalYear}
        fiscalYears={fiscalYears}
        onFiscalYearChange={(year) => {
          if(!mobileDraft.canSwitch())return;
          setSelectedFiscalYear(year);
          setDate("");
        }}
        onCreateFiscalYear={createFiscalYear}
      />}
      {!mobileOverview&&mobileDraft.dirty&&<div className="ttm-draft-recovery"><span>มีการแก้ไขจากมือถือที่ยังไม่บันทึก {mobileDraft.error}</span><button type="button" disabled={mobileDraft.saving} onClick={()=>void mobileDraft.commit()}>บันทึกการแก้ไขทั้งหมด</button><button type="button" disabled={mobileDraft.saving} onClick={mobileDraft.discard}>ทิ้งการแก้ไข</button></div>}
      <main
        className={`${mobileOverview?"ttm-overview-host":"app-page"} min-h-0 flex-1 overscroll-contain print:hidden ${pathname.endsWith("/contact") || pathname.endsWith("/gimini-ai") ? "flex flex-col overflow-hidden" : "space-y-5 overflow-y-auto"}`}
      >
        {tourActive && (
          <p
            role="status"
            className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200"
          >
            กำลังสอนการใช้งาน ·
            รายการตัวอย่างในหน้าที่ไม่มีข้อมูลจะแสดงชั่วคราวและไม่ถูกบันทึก
          </p>
        )}
        {viewAsUid && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-100"
          >
            <span>
              <strong>กำลังดู {school?.name}</strong> ·
              การแก้ไขจะบันทึกในบัญชีผู้ใช้นี้
            </span>
            <button
              onClick={() => onNavigate("Dashboard")}
              className="rounded-lg bg-white px-3 py-1.5 font-semibold text-blue-700 dark:bg-slate-800 dark:text-blue-300"
            >
              กลับ Dashboard
            </button>
          </div>
        )}
        {syncError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200"
          >
            <span>{syncError}</span>
          </div>
        )}
        {reportLoading ? <PageSkeleton label="กำลังโหลดรายงานงบประมาณ"/> : <FinancePageProvider
          value={{
            importMessage,
            school: school?.name ?? "โรงเรียนของคุณ",
            schoolKey: school?.name ?? "new-school",
            fiscalYear: selectedFiscalYear,
            report,
            yearReports,
            reportsLoading:reportLoading,
            onSelectReportDate:(date)=>{setDate(date);setSelectedFiscalYear(fiscalYearOf(date));onNavigate("ภาพรวมงบประมาณ");},
            onDeleteReport:async(date)=>{
              if(readOnly)throw new Error("read_only");
              if(!demo){if(!user)throw new Error("unauthenticated");await deleteBudgetReport(user,date,viewAsUid);}
              const next=schools.map((item,index)=>index===schoolIndex?{...item,reports:item.reports.filter(report=>report.date!==date)}:item);
              cacheSchools(next);setSchools(next);historyCache.current.clear();setInlineHistory(undefined);
              setDate(next[schoolIndex]?.reports.at(-1)?.date??"");
            },
            allReports:
              tourActive && !school?.reports.length
                ? [tourReport]
                : school?.reports || [],
            user,
            viewAsUid,
            demo,
            tourActive,
            categories: [
              ...new Set(
                (report?.rows || school?.reports.at(-1)?.rows || exampleRows)
                  .filter((row) => !row.group)
                  .map((row) => row.name),
              ),
            ],
            reportFormDate:
              report?.date ??
              (currentFiscalYear() === selectedFiscalYear
                ? today()
                : firstDayOfFiscalYear(selectedFiscalYear)),
            onPreview: report ? () => setPreviewOpen(true) : undefined,
            onNavigate,
            onProjectCount: setProjectCount,
            overview: isMobile ? mobileView : (
              <>
                {!report ? (
                  <section
                    data-tour="empty-report"
                    className="rounded-2xl border border-dashed border-slate-300 p-10 text-center dark:border-slate-700"
                  >
                    <span className="mx-auto mb-5 grid size-16 place-items-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-300">
                      <GraduationCap size={32} />
                    </span>
                    <h2 className="text-xl font-medium">
                      เริ่มใช้งานรายงานของโรงเรียน
                    </h2>
                    <p className="mt-3 text-slate-500">
                      ใช้รายการที่เตรียมไว้และเริ่มยอดที่ 0 บาท บันทึกรายรับ–รายจ่ายได้ทันที
                    </p>
                    <button
                      title={readOnly ? "แพ็กเกจหมดอายุ" : undefined}
                      disabled={readOnly || savingReport || reportLoading}
                      onClick={openCarryForward}
                      className="mt-6 rounded-lg bg-blue-700 px-5 py-3 text-white"
                    >
                      {savingReport?"กำลังเริ่มใช้งาน…":"เริ่มใช้งาน"}
                    </button>
                    <button type="button" disabled={readOnly} onClick={()=>begin("template")} className="ml-3 mt-3 rounded-lg border border-slate-300 px-4 py-3 text-sm dark:border-slate-600">เตรียมรายการประเภทเงิน</button>
                  </section>
                ) : (
                  <>
                    <section
                      data-tour="overview-cards"
                      aria-label="สรุปยอดเงินคงเหลือ"
                      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
                    >
                      {[
                        {
                          label: "เงินคงเหลือรวม",
                          amount: totals.cash + totals.bank + totals.government,
                          Icon: Wallet,
                          tone: "border-blue-200 bg-gradient-to-br from-blue-50 via-white to-cyan-50 dark:border-blue-900 dark:from-blue-950 dark:via-slate-900 dark:to-cyan-950",
                          badge:
                            "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200",
                          line: "bg-blue-500",
                        },
                        {
                          label: "เงินสด",
                          amount: totals.cash,
                          Icon: Banknote,
                          tone: "border-teal-200 bg-gradient-to-br from-teal-50 via-white to-emerald-50 dark:border-teal-900 dark:from-teal-950 dark:via-slate-900 dark:to-emerald-950",
                          badge:
                            "bg-teal-100 text-teal-700 dark:bg-teal-900 dark:text-teal-200",
                          line: "bg-teal-500",
                        },
                        {
                          label: "เงินฝากธนาคาร",
                          amount: totals.bank,
                          Icon: Landmark,
                          tone: "border-violet-200 bg-gradient-to-br from-violet-50 via-white to-blue-50 dark:border-violet-900 dark:from-violet-950 dark:via-slate-900 dark:to-blue-950",
                          badge:
                            "bg-violet-100 text-violet-700 dark:bg-violet-900 dark:text-violet-200",
                          line: "bg-violet-500",
                        },
                        {
                          label: "เงินฝากส่วนราชการผู้เบิก",
                          amount: totals.government,
                          Icon: Building2,
                          tone: "border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50 dark:border-amber-900 dark:from-amber-950 dark:via-slate-900 dark:to-orange-950",
                          badge:
                            "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-200",
                          line: "bg-amber-500",
                        },
                      ].map(({ label, amount, Icon, tone, badge, line }) => (
                        <article
                          key={label}
                          className={`group relative min-w-0 overflow-hidden rounded-2xl border p-4 shadow-sm motion-safe:transition-all motion-safe:duration-300 motion-safe:hover:-translate-y-1 hover:shadow-lg hover:shadow-blue-900/10 dark:hover:shadow-blue-950/30 ${tone}`}
                        >
                          <div
                            aria-hidden="true"
                            className={`absolute -right-9 -top-9 size-32 rounded-full opacity-30 blur-2xl ${line}`}
                          />
                          <div className="relative flex items-center justify-between gap-3">
                            <p className="text-sm font-medium leading-5 text-slate-600 dark:text-slate-300">
                              {label}
                            </p>
                            <span
                              className={`grid size-9 shrink-0 place-items-center rounded-xl motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:rotate-6 motion-safe:group-hover:scale-110 ${badge}`}
                            >
                              <Icon size={20} strokeWidth={1.8} />
                            </span>
                          </div>
                          <strong className="relative mt-2 block break-words text-[clamp(1.35rem,2vw,1.85rem)] font-bold tracking-tight tabular-nums">
                            ฿ <AnimatedNumber value={amount} format={money} />
                          </strong>
                          <div className="relative mt-3 flex items-center gap-2 border-t border-slate-200/70 pt-2 text-xs text-slate-500 dark:border-slate-700/70 dark:text-slate-400">
                            <span className={`size-1.5 rounded-full ${line}`} />{" "}
                            ณ วันที่ {thaiDate(report.date)}
                          </div>
                        </article>
                      ))}
                    </section>
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-blue-100/50 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                        <div>
                          <h2 className="text-lg font-semibold">
                            รายงานเงินคงเหลือประจำวัน
                          </h2>
                          <p className="text-sm text-slate-500">
                            ยอดคงเหลือประจำวันที่ {thaiDate(report.date)}
                            {previousReport &&
                              ` · เคลื่อนไหว ${movementCount} รายการจาก ${thaiDate(previousReport.date)}`}
                          </p>
                        </div>
                        <div className="grid w-full grid-cols-2 items-end gap-2 sm:flex sm:w-auto sm:flex-wrap">
                          <label
                            data-tour="report-date"
                            className="col-span-2 grid gap-1 text-sm font-medium sm:col-span-1"
                          >
                            <ThaiDatePicker
                              value={report.date}
                              availableDates={yearReports.map((r) => r.date)}
                              onChange={(selected) => {
                                if(!mobileDraft.canSwitch())return;
                                setDate(selected);
                                setImportMessage("");
                              }}
                            />
                          </label>
                          <button type="button" onClick={()=>onNavigate("วันที่รายงาน")} className="rounded-lg border border-slate-300 px-4 py-3 text-sm font-semibold dark:border-slate-700">จัดการวันที่</button>
                          {report&&!sameReportRows(restoreMissingOtherRows(report.rows),report.rows)&&<button type="button" disabled={readOnly||savingReport} onClick={()=>void restoreOtherRows()} className="rounded-lg border border-amber-300 px-4 py-3 text-sm font-semibold text-amber-700 dark:text-amber-300">ปรับรายการประเภทเงิน</button>}
                          <button
                            data-tour="edit-form"
                            title={
                              readOnly
                                ? "แพ็กเกจหมดอายุ กรุณาต่ออายุเพื่อใช้งาน"
                                : undefined
                            }
                            disabled={readOnly}
                            onClick={() => begin("template")}
                            className="inline-flex h-12 min-w-40 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium motion-safe:transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-sm dark:border-slate-700 dark:bg-slate-900"
                          >
                            <Pencil size={16} />
                            จัดแบบเอกสาร
                          </button>
                          {dailyReportMode === "automatic" && (
                            <button
                              type="button"
                              onClick={() => onNavigate("ตั้งค่าการใช้งาน")}
                              className="h-12 rounded-xl border border-emerald-500/40 px-4 text-sm text-emerald-700 dark:text-emerald-300"
                            >
                              เพิ่มวันอัตโนมัติ · ตั้งค่า
                            </button>
                          )}
                          {(dailyReportMode === "manual" ||
                            !school?.reports.length) && (
                            <button
                              data-tour="add-day"
                              title={
                                readOnly
                                  ? "แพ็กเกจหมดอายุ กรุณาต่ออายุเพื่อใช้งาน"
                                  : undefined
                              }
                              disabled={readOnly}
                              onClick={openCarryForward}
                              className="h-12 min-w-40 rounded-xl border border-blue-600 px-4 text-sm font-medium text-blue-700 motion-safe:transition-all hover:-translate-y-0.5 hover:bg-blue-50 hover:shadow-sm dark:text-blue-300 dark:hover:bg-blue-950"
                            >
                              + เพิ่มวันใหม่
                            </button>
                          )}
                          <button
                            data-tour="report-preview"
                            type="button"
                            aria-label="ดูตัวอย่างเอกสาร"
                            title="ดูตัวอย่างเอกสาร"
                            onClick={() => setPreviewChoiceOpen(true)}
                            className="inline-flex size-12 items-center justify-center rounded-xl bg-blue-700 text-white shadow-sm motion-safe:transition-all hover:-translate-y-0.5 hover:bg-blue-800"
                          >
                            <FileText size={18} />
                          </button>
                        </div>
                      </div>
                      {historyLoadError&&<p role="status" className="px-5 py-2 text-sm text-rose-700">โหลดจำนวนเพิ่ม–ลดบางรายการไม่สำเร็จ กรุณาเปิดหน้านี้ใหม่</p>}
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[1200px] border-collapse text-left text-sm tabular-nums">
                          <thead className="bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            <tr>
                              {[
                                "ประเภทเงิน",
                                "เงินสด",
                                "เงินฝากธนาคาร",
                                "เงินฝากส่วนราชการผู้เบิก",
                                "รวม",
                                "หมายเหตุ",
                                "ประวัติ",
                              ].map((label, index) => (
                                <th
                                  key={label}
                                  scope="col"
                                  className={`px-5 py-3 font-semibold ${index > 0 && index < 5 ? "text-right" : ""}`}
                                >
                                  {label}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {[report].map((day) => {
                              const amounts = day.rows.reduce(
                                (sum, row) => ({
                                  cash: sum.cash + (row.group ? 0 : row.cash),
                                  bank: sum.bank + (row.group ? 0 : row.bank),
                                  government:
                                    sum.government +
                                    (row.group ? 0 : row.government),
                                }),
                                { cash: 0, bank: 0, government: 0 },
                              );
                              return (
                                <Fragment key={day.date}>
                                  {day.rows.map((row, i) => {
                                    const deltas = (
                                      ["cash", "bank", "government"] as const
                                    ).map((field) => movement(row, field));
                                    const changed = wasEdited(row)||deltas.some(
                                      (delta) => delta !== 0,
                                    );
                                    const transactionLink=budgetTransactionLink(row,day.date);
                                    const totalDelta = deltas.reduce(
                                      (sum, delta) => sum + delta,
                                      0,
                                    );
                                    return (
                                      <tr
                                        key={`${day.date}-${i}`}
                                        className={`transition-colors duration-200 ${
                                          changed
                                            ? "bg-amber-50/60 hover:bg-amber-100/70 dark:bg-amber-950/20 dark:hover:bg-amber-950/35"
                                            : "hover:bg-blue-50/70 dark:hover:bg-slate-800/60"
                                        }`}
                                      >
                                        <th
                                          scope="row"
                                          className={`px-5 py-4 ${row.group ? "font-bold text-blue-700 dark:text-blue-300" : "font-medium"}`}
                                        >
                                          <span
                                            className="block"
                                            style={{
                                              paddingLeft: `${(row.level ?? 0) * 20}px`,
                                            }}
                                          >
                                            {row.name}
                                          </span>
                                        </th>
                                        {(
                                          [
                                            "cash",
                                            "bank",
                                            "government",
                                          ] as const
                                        ).map((field) => {
                                          const delta = movement(row, field);
                                          return (
                                            <td
                                              key={field}
                                              className="px-3 py-2 text-right"
                                            >
                                              <div className="flex flex-col items-end gap-1">
                                                {row.group ? null : (
                                                  <button
                                                    data-tour="balance-cell"
                                                    type="button"
                                                    title={
                                                      readOnly
                                                        ? "แพ็กเกจหมดอายุ กรุณาต่ออายุเพื่อใช้งาน"
                                                        : undefined
                                                    }
                                                    disabled={readOnly}
                                                    onClick={() =>
                                                      openCell(i, field)
                                                    }
                                                    aria-label={`แก้ไข ${field} ${row.name}`}
                                                    className="min-w-28 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-right font-medium text-blue-800 hover:border-blue-500 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200"
                                                  >
                                                    {money(row[field])}
                                                  </button>
                                                )}
                                                {delta !== 0 && (
                                                  <span
                                                    className={`text-xs font-semibold ${delta > 0 ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}
                                                  >
                                                    {delta > 0 ? "▲ เพิ่ม" : "▼ ลด"}{" "}
                                                    {money(Math.abs(delta))} บาท
                                                  </span>
                                                )}
                                              </div>
                                            </td>
                                          );
                                        })}
                                        <td className="px-5 py-4 text-right font-semibold">
                                          {row.group
                                            ? null
                                            : money(
                                                row.cash +
                                                  row.bank +
                                                  row.government,
                                              )}
                                          {totalDelta !== 0 && (
                                            <span
                                              className={`block text-xs ${totalDelta > 0 ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}
                                            >
                                              {totalDelta > 0 ? "▲" : "▼"}{" "}
                                              {money(Math.abs(totalDelta))}
                                            </span>
                                          )}
                                        </td>
                                        <td className="px-3 py-2 text-slate-500">
                                          {row.group ? null : (
                                            <button
                                              type="button"
                                              title={
                                                readOnly
                                                  ? "แพ็กเกจหมดอายุ กรุณาต่ออายุเพื่อใช้งาน"
                                                  : undefined
                                              }
                                              disabled={readOnly}
                                              onClick={() =>
                                                openCell(i, "note")
                                              }
                                              className={`min-w-24 rounded-lg border px-3 py-2 text-left hover:border-blue-500 ${row.note?.trim() ? "border-blue-200 bg-blue-50 font-medium text-blue-700 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300" : "border-slate-200 text-slate-400 dark:border-slate-700 dark:text-slate-500"}`}
                                            >
                                              {row.note?.replace(
                                                /(^|\n)กิจกรรม:\s*/g,
                                                "$1",
                                              ) || "เพิ่มหมายเหตุ"}
                                            </button>
                                          )}
                                        </td>
                                        <td className="px-4 py-3">
                                          {transactionLink ? (
                                            <Link
                                              to={transactionLink}
                                              className="inline-flex flex-col gap-1 whitespace-nowrap rounded-lg border border-blue-300 px-3 py-2 transition-colors hover:bg-blue-50 dark:border-blue-800 dark:hover:bg-blue-950"
                                            >
                                              <span className="text-sm text-slate-700 dark:text-slate-300">
                                                {row.lastActivity?.actor ? actorDisplayName(row.lastActivity.actor) : "—"}
                                              </span>

                                              <span className="text-xs text-blue-600 dark:text-blue-300">
                                                {budgetActivityTime(
                                                  row.lastActivity?.at,
                                                )}{" "}
                                                ↗
                                              </span>
                                            </Link>
                                          ) : (
                                            !row.group && (
                                              <>
                                                <div className="text-sm text-slate-700 dark:text-slate-300">
                                                  {row.lastActivity?.actor ? actorDisplayName(row.lastActivity.actor) : "—"}
                                                </div>

                                                <div className="mt-1 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                                                  {budgetActivityTime(
                                                    row.lastActivity?.at,
                                                  )}
                                                </div>
                                              </>
                                            )
                                          )}

                                        </td>
                                      </tr>
                                    );
                                  })}
                                  <tr className="bg-slate-50 font-semibold dark:bg-slate-800/70">
                                    <th
                                      scope="row"
                                      className="px-5 py-4 text-left"
                                    >
                                      รวมทั้งสิ้น
                                    </th>
                                    <td className="px-5 py-4 text-right">
                                      {money(amounts.cash)}
                                    </td>
                                    <td className="px-5 py-4 text-right">
                                      {money(amounts.bank)}
                                    </td>
                                    <td className="px-5 py-4 text-right">
                                      {money(amounts.government)}
                                    </td>
                                    <td className="px-5 py-4 text-right text-blue-700 dark:text-blue-300">
                                      {money(balanceOf(day))}
                                    </td>
                                    <td colSpan={2} />
                                  </tr>
                                </Fragment>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  </>
                )}
              </>
            ),
          }}
        >
          <Outlet />
        </FinancePageProvider>}
      </main>
      {isMobile&&<div className="ttm-nav-shell" data-theme={dark?'dark':'light'}>
        <MobileBottomNavigation items={mobilePrimaryIds.map(id=>mobileNavItems.find(item=>item.id===id)!)} active={active} onNavigate={mobileNavigate} onMore={()=>setMobileMenuOpen(true)}/>
      </div>}
      {isMobile&&mobileMenuOpen&&<MobileBottomSheet theme={dark?'dark':'light'} title="เมนูทั้งหมด" onClose={()=>setMobileMenuOpen(false)}>{mobileNavItems.map(item=><button type="button" className="ttm-sheetitem" key={item.id} onClick={()=>{setMobileMenuOpen(false);mobileNavigate(item.id)}}><NavigationIcon id={item.id}/>{item.label}</button>)}</MobileBottomSheet>}
      {mobileNewYear&&<MobileBottomSheet theme={dark?'dark':'light'} title="เปิดปีงบประมาณใหม่" onClose={()=>{if(!mobileNewYear.busy)setMobileNewYear(undefined)}}><form onSubmit={async(event)=>{event.preventDefault();const selected=mobileNewYear;setMobileNewYear({...selected,busy:true,error:undefined});const message=await createFiscalYear(Number(selected.year),selected.carry);if(message)setMobileNewYear({...selected,busy:false,error:message});else setMobileNewYear(undefined)}}><label className="ttm-note">ปีงบประมาณ พ.ศ.<input type="number" required min="2500" max="2900" value={mobileNewYear.year} onChange={event=>setMobileNewYear({...mobileNewYear,year:event.target.value})}/></label><label><input type="checkbox" checked={mobileNewYear.carry} onChange={event=>setMobileNewYear({...mobileNewYear,carry:event.target.checked})}/> ยกยอดจากปีที่ผ่านมา</label>{mobileNewYear.error&&<p role="alert">{mobileNewYear.error}</p>}<button type="submit" className="ttm-sheetitem" disabled={mobileNewYear.busy||readOnly}>เปิดปีงบประมาณ</button></form></MobileBottomSheet>}
      {mobileHistory&&<MobileBottomSheet theme={dark?'dark':'light'} title={`ประวัติ ${mobileHistory.title}`} onClose={()=>{mobileHistoryRequest.current++;setMobileHistory(undefined)}}>
        {mobileHistory.loading&&<p role="status">กำลังโหลดประวัติ...</p>}{mobileHistory.error&&<p role="alert">{mobileHistory.error}</p>}
        {!mobileHistory.loading&&!mobileHistory.error&&!mobileHistory.events.length&&<p>ยังไม่มีประวัติรายการนี้</p>}
        {mobileHistory.events.map(event=><article key={event.id} className="ttm-history-item"><b>{event.activity.actor.name||event.activity.actor.email}</b><p>{budgetActivityTime(event.activity.at)}</p>{event.changes.filter(change=>change.rowIndex===mobileHistory.index).map((change,i)=><p key={i}>{change.after?`เงินสด ${money(change.after.cash)} · ธนาคาร ${money(change.after.bank)} · ส่วนราชการ ${money(change.after.government)} · ${change.after.note??''}`:'ลบรายการ'}</p>)}</article>)}
        {mobileHistory.error&&<button type="button" onClick={()=>void showMobileHistory(mobileHistory.index)}>ลองใหม่</button>}
        {mobileHistory.next&&<button type="button" disabled={mobileHistory.loading} onClick={()=>void showMobileHistory(mobileHistory.index,mobileHistory.next)}>โหลดประวัติเพิ่ม</button>}
      </MobileBottomSheet>}
      {previewChoiceOpen && school && report && (
        <Suspense
          fallback={
            <ListSkeleton label="กำลังเปิดตัวเลือก…"/>
          }
        >
          <ReportPreviewChoice
            key={`${user?.uid || "demo"}:${viewAsUid || "self"}:${school.name}`}
            school={school.name}
            date={report.date}
            rows={report.rows}
            user={user}
            demo={demo}
            viewAsUid={viewAsUid}
            readOnly={readOnly}
            onClose={() => setPreviewChoiceOpen(false)}
            onLayout={() => {
              setPreviewChoiceOpen(false);
              setPreviewOpen(true);
            }}
          />
        </Suspense>
      )}
      {previewOpen && report && (
        <DailyReportExport
          school={school.name}
          date={report.date}
          rows={report.rows}
          onClose={() => setPreviewOpen(false)}
        />
      )}
      {cellEdit && (
        <ModalPortal>
          <div
            className={`fixed inset-0 z-[60] bg-slate-950/60 p-4 ${tourActive ? "flex items-end justify-center" : "grid place-items-center"}`}
          >
            <section
              data-tour="tour-active-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="cell-title"
              className={`w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-900 ${tourActive ? "max-h-[calc(100dvh-300px)] overflow-y-auto" : ""}`}
            >
              <div className="flex items-start justify-between gap-3">
                <h2 id="cell-title" className="min-w-0 text-lg font-semibold">
                  {rows[cellEdit.index].name}
                </h2>
                <button type="button" aria-label="ปิดหน้าต่างแก้ไขยอดเงิน" onClick={() => setCellEdit(null)} className="-mr-2 -mt-2 grid size-10 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800">
                  <X size={20} />
                </button>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                {cellEdit.field === "note"
                  ? "แก้ไขหมายเหตุ"
                  : {
                      cash: "เงินสด",
                      bank: "เงินฝากธนาคาร",
                      government: "เงินฝากส่วนราชการผู้เบิก",
                    }[cellEdit.field]}
              </p>
              {cellEdit.field === "note" ? (
                <textarea
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  rows={4}
                  className={`${input} mt-4`}
                  placeholder="หมายเหตุ"
                />
              ) : (
                <>
                  <div className="mt-4 rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
                    <p className="text-sm text-slate-500">ยอดเดิม</p>
                    <p className="mt-1 text-2xl font-semibold tabular-nums">
                      ฿ {money(rows[cellEdit.index][cellEdit.field])}
                    </p>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    {(
                      [
                        ["add", "+ เพิ่ม"],
                        ["subtract", "− ลด"],
                        cellEdit.field === "government"
                          ? ["set", "= กำหนดใหม่"]
                          : [
                              "transfer",
                              cellEdit.field === "cash"
                                ? "นำเข้าธนาคาร"
                                : "ถอนเงินสด",
                            ],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => {
                          setOperation(
                            value as "add" | "subtract" | "set" | "transfer",
                          );
                          setCellError("");
                        }}
                        className={`rounded-lg border px-2 py-3 text-sm font-medium ${operation === value ? "border-blue-700 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300" : "border-slate-300 dark:border-slate-700"}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <label className="mt-4 grid gap-2 text-sm">
                    จำนวนเงิน
                    <input
                      autoFocus
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      value={amountInput}
                      onChange={(e) => {
                        setAmountInput(e.target.value);
                        setCellError("");
                      }}
                      className={input}
                      placeholder="0.00"
                    />
                  </label>
                  <div className="mt-4 flex items-center justify-between rounded-lg bg-blue-50 p-3 font-semibold dark:bg-blue-950">
                    <span>ยอดใหม่</span>
                    <output className="tabular-nums">
                      ฿{" "}
                      {money(
                        operation === "set"
                          ? Number(amountInput || 0)
                          : rows[cellEdit.index][cellEdit.field] +
                              (operation === "add" ? 1 : -1) *
                                Number(amountInput || 0),
                      )}
                    </output>
                  </div>
                  {operation === "transfer" &&
                    cellEdit.field !== "government" && (
                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                        {cellEdit.field === "cash" ? "เงินฝากธนาคาร" : "เงินสด"}
                        หลังโอน: ฿{" "}
                        {money(
                          rows[cellEdit.index][
                            cellEdit.field === "cash" ? "bank" : "cash"
                          ] + Number(amountInput || 0),
                        )}
                      </p>
                    )}
                  <label className="mt-4 grid gap-2 text-sm">
                    หมายเหตุ
                    <textarea
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      rows={2}
                      className={input}
                      placeholder="ใส่หมายเหตุได้ในครั้งเดียว"
                    />
                  </label>
                </>
              )}
              {cellError && (
                <p role="alert" className="mt-2 text-sm text-red-600">
                  {cellError}
                </p>
              )}
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCellEdit(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 dark:border-slate-700"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={applyCell}
                  disabled={savingReport}
                  className="rounded-lg bg-blue-700 px-4 py-2.5 text-white disabled:opacity-50"
                >
                  {savingReport ? "กำลังบันทึก…" : "ใช้ค่านี้"}
                </button>
              </div>
            </section>
          </div>
        </ModalPortal>
      )}
      {carryOpen && (
        <ModalPortal>
          <div
            className={`fixed inset-0 z-50 bg-slate-950/60 p-4 ${tourActive ? "flex items-end justify-center" : "grid place-items-center"}`}
            role="presentation"
          >
            <section
              data-tour="tour-active-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="carry-title"
              className={`w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900 ${tourActive ? "max-h-[calc(100dvh-300px)] overflow-y-auto" : ""}`}
            >
              <h2 id="carry-title" className="text-xl font-semibold">
                เพิ่มวันใหม่
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                เลือกวันที่ ระบบยกยอดล่าสุดให้
              </p>
              {!demo&&!viewAsUid&&canManageDailySettings&&<section className="ttm-day-setup">
                <p className="text-xs text-slate-500 dark:text-slate-400">เปลี่ยนภายหลังได้ที่ เพิ่มเติม → ตั้งค่าการใช้งาน</p>
                {(needsDailySetup||editingDailySetup)?<>
                  <fieldset disabled={dailySetupBusy} className="ttm-mode-options"><legend>รูปแบบการเพิ่มวัน</legend>{([['manual','เพิ่มวันเอง','กดเพิ่มวันเมื่อต้องการ'],['automatic','เพิ่มวันอัตโนมัติ','สร้างวันใหม่ให้ทุกวัน หลังบันทึกวันแรก']] as const).map(([value,label,description])=><label key={value}><input type="radio" name="first-report-mode" value={value} checked={dailySetupChoice===value} onChange={()=>setDailySetupChoice(value)}/><span><b>{label}</b><small>{description}</small></span></label>)}</fieldset>
                  {dailySetupError&&<p role="alert" className="ttm-error">{dailySetupError}</p>}
                </>:<p>{dailyReportMode==='automatic'?'เพิ่มวันอัตโนมัติ':'เพิ่มวันเอง'} · บันทึกไว้สำหรับโรงเรียนแล้ว <button type="button" onClick={()=>{setDailySetupChoice(dailyReportMode);setEditingDailySetup(true)}}>เปลี่ยน</button></p>}
              </section>}
              <label className="mt-5 grid gap-2 text-sm font-medium">
                วันที่ต้องการสร้างรายงาน
                <ThaiDatePicker
                  value={carryTarget}
                  onChange={(selected) => {
                    setSelectedDay(selected);
                    setCarryError("");
                  }}
                />
              </label>
              <div className="mt-4 rounded-lg bg-slate-50 p-4 text-sm dark:bg-slate-800">
                <p>
                  ยอดตั้งต้นจาก{" "}
                  <strong>
                    {carrySource
                      ? thaiDate(carrySource.date)
                      : "แบบฟอร์มของโรงเรียน (เริ่มที่ 0 บาท)"}
                  </strong>
                </p>
                <p className="mt-1">
                  ไปวันที่ <strong>{thaiDate(carryTarget)}</strong>
                </p>
                {carrySource && (
                  <p className="mt-2 font-semibold">
                    ยอดคงเหลือ ฿ {money(balanceOf(carrySource))}
                  </p>
                )}
              </div>
              {carryExists && (
                <p
                  role="alert"
                  className="mt-3 text-sm text-amber-700 dark:text-amber-300"
                >
                  วันที่นี้มีรายงานแล้ว กรุณาเลือกวันอื่น
                </p>
              )}
              {carryError && (
                <p role="alert" className="mt-3 text-sm text-red-600">
                  {carryError}
                </p>
              )}
              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setCarryOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 dark:border-slate-700"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={
                    readOnly || !carryTarget || Boolean(carryExists) || savingReport || dailySetupBusy || (canManageDailySettings && (needsDailySetup || editingDailySetup) && !dailySetupChoice)
                  }
                  onClick={confirmCarryForward}
                  className="rounded-lg bg-blue-700 px-4 py-2.5 text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  สร้างรายงานวันใหม่
                </button>
              </div>
            </section>
          </div>
        </ModalPortal>
      )}
      <FinanceFormBuilder open={open&&formMode==='template'} schoolName={school?.name??initialSchoolName}
        items={formItems(rows)} theme={dark?'dark':'light'} loading={savingReport}
        createId={()=>crypto.randomUUID()} onClose={()=>setOpen(false)} onSave={saveStructure}
        onImportExcel={importStructure} canChange={(_before,after)=>{try{mergeForm(report?.rows??rows,after);return undefined}catch(error){return error instanceof Error?error.message:'โครงสร้างไม่ถูกต้อง'}}}/>
      {open && formMode !== 'template' && (
        <ModalPortal>
          <div
            className={`fixed inset-0 z-50 bg-slate-950/70 p-3 backdrop-blur-sm ${tourActive ? "flex items-end justify-center" : "grid place-items-center"}`}
          >
            <form
              data-tour="tour-active-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="school-finance-form-title"
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
              className={`flex w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white dark:bg-slate-900 ${tourActive ? "max-h-[calc(100dvh-300px)]" : "max-h-[92dvh]"}`}
            >
              <header className="flex shrink-0 items-center justify-between border-b border-slate-200 p-5 dark:border-slate-700">
                <h2 id="school-finance-form-title" className="text-lg font-semibold">
                  กรอกยอดรายวัน
                </h2>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="ปิด"
                  disabled={importing}
                >
                  <X />
                </button>
              </header>
              <div className="min-h-0 space-y-5 overflow-auto p-4 sm:p-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-2 text-sm">
                    ชื่อโรงเรียน
                    <input required value={name} readOnly className={input} />
                  </label>
                  {formMode === "balance" && (
                    <label className="space-y-2 text-sm">
                      วันที่รายงาน
                      <input required type="hidden" value={reportDate} />
                      <ThaiDatePicker
                        value={reportDate}
                        onChange={setReportDate}
                      />
                    </label>
                  )}
                </div>
                {formMode === "balance" && (
                  <section className="rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/40">
                    <h3 className="font-semibold">นำเข้ายอดตั้งต้นจาก Excel</h3>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      นำเข้าไฟล์เดียวเพื่อใช้เป็นยอดตั้งต้นของวันที่รายงานที่เลือก
                      ไม่จำเป็นต้องมีรายงานย้อนหลังหรือใช้ชื่อชีตเป็นวันที่
                    </p>
                    <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-700 px-4 py-3 text-sm font-medium text-white">
                      <FileSpreadsheet size={18} /> นำเข้า Excel
                      <input
                        className="sr-only"
                        type="file"
                        accept=".xlsx,.xls"
                        aria-label="นำเข้า Excel"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void importWorkbook(file);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {importMessage && (
                      <p role="status" className="mt-2 text-sm">
                        {importMessage}
                      </p>
                    )}
                    {pendingImport && (
                      <div className="mt-4 rounded-xl border border-blue-200 bg-white p-4 text-sm dark:border-blue-800 dark:bg-slate-900">
                        <p className="font-semibold">นำเข้ายอดวันที่ {thaiDate(reportDate)} เพียงวันเดียว</p>
                        <label className="mt-3 block">
                          ชีตที่ต้องการนำเข้า
                          <select aria-label="ชีตที่ต้องการนำเข้า" value={importSheetIndex} disabled={importing}
                            onChange={event=>setImportSheetIndex(Number(event.target.value))}
                            className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
                            {pendingImport.reports.map((item,index)=><option key={index} value={index}>{item.sourceSheet||`ชีต ${index+1}`}</option>)}
                          </select>
                        </label>
                        <p className="mt-2 text-slate-500">ใช้เฉพาะยอดเงินในชีตที่เลือก วันที่ในไฟล์จะไม่เปลี่ยนวันที่รายงาน</p>
                        {school?.reports.some(saved=>saved.date===reportDate)&&<p className="mt-2 text-amber-600">วันที่นี้มีรายงานอยู่แล้ว การยืนยันจะแทนที่ยอดของวันนี้</p>}
                        <div className="mt-4 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => void confirmImport()}
                            disabled={importing}
                            className="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-50"
                          >
                            {importing
                              ? "กำลังนำเข้า…"
                              : "ยืนยันนำเข้าวันที่เลือก"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPendingImport(null);
                              setImportMessage("");
                            }}
                            disabled={importing}
                            className="rounded-lg border border-slate-300 px-4 py-2 dark:border-slate-700"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                )}
                  <>
                    <p className="text-sm text-slate-500">
                      เลือกประเภทเงินแล้วกรอกยอด ช่องรวมจะคำนวณให้อัตโนมัติ
                    </p>
                    {rows.map((row, i) =>
                      row.group ? (
                        <div
                          key={i}
                          className="rounded-lg bg-slate-100 px-4 py-3 font-semibold dark:bg-slate-800"
                          style={{ marginLeft: `${(row.level ?? 0) * 12}px` }}
                        >
                          {row.name}
                        </div>
                      ) : (
                        <article
                          key={i}
                          className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"
                        >
                          <h3
                            className="mb-4 font-semibold"
                            style={{ marginLeft: `${(row.level ?? 0) * 12}px` }}
                          >
                            {row.name}
                          </h3>
                          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                            {(["cash", "bank", "government"] as const).map(
                              (field, j) => (
                                <label
                                  key={field}
                                  className="grid gap-1 text-sm text-slate-600 dark:text-slate-300"
                                >
                                  {
                                    [
                                      "เงินสด",
                                      "ธนาคาร",
                                      "เงินฝากส่วนราชการผู้เบิก",
                                    ][j]
                                  }
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    inputMode="decimal"
                                    value={row[field]}
                                    onChange={(e) =>
                                      setRows(
                                        rows.map((r, k) =>
                                          k === i
                                            ? {
                                                ...r,
                                                [field]: Number(e.target.value),
                                              }
                                            : r,
                                        ),
                                      )
                                    }
                                    className={input}
                                  />
                                </label>
                              ),
                            )}
                          </div>
                          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-sm font-semibold dark:border-slate-800">
                            <span>รวม</span>
                            <output className="tabular-nums">
                              {money(row.cash + row.bank + row.government)} บาท
                            </output>
                          </div>
                          <label className="mt-3 grid gap-1 text-sm text-slate-600 dark:text-slate-300">
                            หมายเหตุ
                            <input
                              value={row.note ?? ""}
                              onChange={(e) =>
                                setRows(
                                  rows.map((r, k) =>
                                    k === i
                                      ? { ...r, note: e.target.value }
                                      : r,
                                  ),
                                )
                              }
                              className={input}
                            />
                          </label>
                        </article>
                      ),
                    )}
                  </>
                {error && (
                  <p role="alert" className="text-red-600">
                    {error}
                  </p>
                )}
              </div>
              <footer className="flex shrink-0 justify-end gap-3 border-t border-slate-200 p-4 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  disabled={importing}
                  className="rounded-lg px-4 py-3"
                >
                  ยกเลิก
                </button>
                <button
                  disabled={savingReport || importing || Boolean(pendingImport)}
                  className="rounded-lg bg-blue-700 px-5 py-3 text-white disabled:opacity-50"
                >
                  {savingReport
                    ? "กำลังบันทึก…"
                    : "บันทึกยอดรายวัน"}
                </button>
              </footer>
            </form>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}




