import ProjectFinanceCard from "../ProjectFinanceCard/ProjectFinanceCard";
import useMobileViewport from "../MobileDashboard/useMobileViewport";
import { useExportQuota } from "../../shared/components/ExportQuota";
/* eslint-disable react-hooks/set-state-in-effect */
import {
  expenseTypes,
  expenseTypeLabel,
  type ExpenseType,
} from "../../shared/const/expenseTypes";
import { demoProjectData } from "./const/projectDemo";
import PageSkeleton, {
  DocumentSkeleton,
} from "../../shared/components/LoadingSkeleton";
import ModalPortal from "../../shared/components/ModalPortal";
import TransactionAuthorLine from "../../shared/components/TransactionAuthorLine";
import { useSearchParams } from "react-router-dom";
import { useFeedbackState } from "../../shared/funtion/useFeedbackState";
import { useFinanceReadOnly } from "../../shared/FinanceAccess";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
  ArrowLeft,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useFinancePage } from "../schoolFinance/const/financePageState";
import {
  loadDemoReports,
  saveDemoReports,
} from "../../features/auth/demoFinanceStore";
import {
  currentFiscalYear,
  fiscalYearOf,
  firstDayOfFiscalYear,
  todayIso,
} from "../../shared/funtion/fiscalYear";
import ThaiDatePicker from "../../shared/components/ThaiDatePicker";
import { readProjectWorkbook } from "./const/readProjectWorkbook";
import ProjectEditor from "./components/ProjectEditor";
import DepartmentSpendingDashboard from "./components/DepartmentSpendingDashboard";
import ActivityBalanceCard from "./components/ActivityBalanceCard";
import { projectFundUsage } from "./const/projectFundUsage";
import { thaiDate } from "../../shared/funtion/thaiDate";
import {
  newId,
  projectNameError,
  ProjectInputError,
  projectBudget,
  projectExpenseId,
  type SchoolProject,
} from "./const/projectModel";
import { formatMoneyInput, parseMoneyInput } from "./const/moneyFormat";
import {
  deleteProject as deleteRemoteProject,
  deleteProjectAttachment,
  downloadProjectAttachment,
  loadProjects,
  removeProjectExpense,
  saveProject,
  saveProjectExpense,
  uploadProjectAttachment,
  type ProjectAttachment,
  type ProjectExpense,
} from "../../config/services/projects.service";

const ProjectReportPage = lazy(() => import("./components/ProjectReportPage"));
const money = (value: number) =>
  new Intl.NumberFormat("th-TH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
const input =
  "mt-1 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800";
const button =
  "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold";
const saveError = (cause: unknown) =>
  cause instanceof ProjectInputError
    ? cause.message
    : axios.isAxiosError(cause) && cause.response?.status === 409
      ? "ข้อมูลถูกแก้ไขจากอีกเครื่อง กรุณารีเฟรชหน้าแล้วลองใหม่"
      : axios.isAxiosError(cause) && cause.response?.status === 422
        ? "ปรับยอดรายวันไม่ได้ กรุณาตรวจประเภทเงิน ช่องทางจ่าย และยอดคงเหลือของวันที่เลือก"
        : "บันทึกข้อมูลโครงการไม่สำเร็จ กรุณาลองใหม่";
type ExpenseDraft = {
  expenseType?: ExpenseType;
  activityId: string;
  allocationId: string;
  date: string;
  category: string;
  description: string;
  amount: string;
  documentNo: string;
  account: "cash" | "bank" | "government" | "";
  attachment?: ProjectAttachment;
};
type PreviewExpense = ProjectExpense;

function updateDemoExpense(previous?: PreviewExpense, next?: PreviewExpense) {
  const reports = loadDemoReports();
  const changes = new Map<string, (typeof reports)[number]>();
  for (const [expense, amount] of [
    [previous, previous?.amount],
    [next, next ? -next.amount : undefined],
  ] as const) {
    if (!expense || amount === undefined || !expense.account) continue;
    const report =
      changes.get(expense.date) ||
      reports.find((item) => item.date === expense.date) ||
      [...reports]
        .filter((item) => item.date < expense.date)
        .sort((a, b) => b.date.localeCompare(a.date))[0];
    if (!report) throw new Error("ไม่พบรายงานเงินคงเหลือสำหรับวันที่เลือก");
    const base =
      report.date === expense.date
        ? report
        : {
            ...report,
            date: expense.date,
            rows: report.rows.map((row) => ({ ...row, note: "" })),
          };
    let found = false;
    const rows = base.rows.map((row) => {
      if (row.group || row.name !== expense.category) return row;
      found = true;
      const updated = row[expense.account!] + amount;
      if (updated < 0) throw new Error("ยอดคงเหลือไม่พอจ่าย");
      const notes = row.note ? row.note.split("\n") : [];
      if (amount > 0) {
        const index = notes.indexOf(expense.note);
        if (index >= 0) notes.splice(index, 1);
      } else notes.push(expense.note);
      return { ...row, [expense.account!]: updated, note: notes.join("\n") };
    });
    if (!found) throw new Error("ไม่พบประเภทเงินในรายงาน");
    changes.set(expense.date, { ...base, rows });
  }
  if (changes.size)
    saveDemoReports([
      ...reports.filter((item) => !changes.has(item.date)),
      ...changes.values(),
    ]);
}

export default function ProjectWorkspacePage() {
  const quota = useExportQuota();
  const readOnly = useFinanceReadOnly();
  const isMobile = useMobileViewport();
  const [sourceParams, setSourceParams] = useSearchParams();
  const sourceDate = sourceParams.get("sourceDate") || "";
  const sourceCategory = sourceParams.get("sourceCategory") || "";
  const sourceProject = sourceParams.get("projectId") || "";
  const sourceEntry = sourceParams.get("entryId") || "";
  const sourceFilter = Boolean(sourceDate || sourceCategory || sourceEntry);
  const matchesSource = (entry: PreviewExpense) =>
    (!sourceDate || entry.date === sourceDate) &&
    (!sourceCategory || entry.category === sourceCategory) &&
    (!sourceEntry || entry.id === sourceEntry);
  const {
    school,
    schoolKey,
    fiscalYear,
    yearReports,
    user,
    viewAsUid,
    demo,
    tourActive,
    onProjectCount,
  } = useFinancePage();
  const [projects, setProjects] = useState<SchoolProject[]>([]);
  const [expenses, setExpenses] = useState<PreviewExpense[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const reportOpen = sourceParams.get("report") === "1";
  const setReportOpen = (open: boolean) =>
    setSourceParams((current) => {
      const next = new URLSearchParams(current);
      if (open) {
        next.set("report", "1");
        next.set("projectId", selectedId || sourceProject);
      } else next.delete("report");
      return next;
    });
  const [draft, setDraft] = useState<SchoolProject | null>(null);
  const [reportTourTarget, setReportTourTarget] = useState("");
  const [expenseDraft, setExpenseDraft] = useState<ExpenseDraft | null>(null);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<SchoolProject[] | null>(
    null,
  );
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("ทั้งหมด");
  const [ownerFilter, setOwnerFilter] = useState("");
  const [spendingView, setSpendingView] = useState("departments");
  useEffect(() => {
    setOwnerFilter("");
  }, [school, fiscalYear, user?.uid, viewAsUid]);
  const [error, setError] = useFeedbackState("error");
  const scope = demo ? "demo" : `${user?.uid || ""}:${viewAsUid || ""}`;
  const [loadedScope, setLoadedScope] = useState(demo ? "demo" : "");
  const loading = loadedScope !== scope;
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (demo) {
      let active = true;
      queueMicrotask(() => {
        if (active) {
          const sample = demoProjectData(fiscalYear);
          setProjects([sample.project]);
          setExpenses(sample.expenses);
          setSelectedId("");
          setLoadedScope("demo");
        }
      });
      return () => {
        active = false;
      };
    }
    if (!user) return;
    let active = true;
    void loadProjects(user, viewAsUid)
      .then((records) => {
        if (!active) return;
        setProjects(records.map((record) => record.project));
        setExpenses(records.flatMap((record) => record.expenses));
        setSelectedId("");
        setLoadedScope(scope);
      })
      .catch(() => {
        if (active) {
          setProjects([]);
          setExpenses([]);
          setError("โหลดโครงการจากระบบไม่สำเร็จ กรุณาลองใหม่");
          setLoadedScope(scope);
        }
      });
    return () => {
      active = false;
    };
  }, [demo, user, viewAsUid, scope, setError, fiscalYear]);
  const tourProject: SchoolProject = {
    id: "tour-project",
    fiscalYear,
    name: "โครงการพัฒนาสื่อการเรียน",
    department: "ฝ่ายวิชาการ",
    owner: "ครูตัวอย่าง",
    activities: [
      {
        id: "tour-internet",
        name: "ค่าอินเทอร์เน็ต",
        allocations: [
          {
            id: "tour-allocation",
            category: "เงินอุดหนุนค่าใช้จ่ายรายหัว",
            budget: 15000,
          },
        ],
      },
      {
        id: "tour-equipment",
        name: "อุปกรณ์การเรียน",
        allocations: [
          {
            id: "tour-equipment-allocation",
            category: "เงินอุดหนุนค่าใช้จ่ายรายหัว",
            budget: 5000,
          },
        ],
      },
    ],
  };
  const tourExpense: PreviewExpense = {
    id: `${projectExpenseId("tour-project", "tour-internet")}preview`,
    activityId: "tour-internet",
    allocationId: "tour-allocation",
    date: todayIso(),
    category: "เงินอุดหนุนค่าใช้จ่ายรายหัว",
    account: "bank",
    description: "ค่าอินเทอร์เน็ต",
    amount: 1200,
    documentNo: "ตัวอย่าง",
    note: "",
  };
  const displayProjects = tourActive
    ? [tourProject, ...projects]
    : demo && projects.length === 0
      ? [tourProject]
      : projects;
  const viewExpenses = tourActive
    ? [tourExpense, ...expenses]
    : demo && projects.length === 0 && expenses.length === 0
      ? [tourExpense]
      : expenses;
  const selected = displayProjects.find(
    (project) =>
      project.id === (selectedId || sourceProject) &&
      project.fiscalYear === fiscalYear,
  );
  const expenseActivity = selected?.activities.find(
    (activity) => activity.id === expenseDraft?.activityId,
  );
  const expenseAllocation = expenseActivity?.allocations.find(
    (allocation) => allocation.id === expenseDraft?.allocationId,
  );
  const categories = useMemo(
    () => [
      ...new Set(
        yearReports.flatMap((report) =>
          report.rows.filter((row) => !row.group).map((row) => row.name),
        ),
      ),
    ],
    [yearReports],
  );
  const yearProjects = displayProjects.filter(
    (project) => project.fiscalYear === fiscalYear,
  );
  useEffect(() => {
    onProjectCount?.(loading ? undefined : yearProjects.length);
    return () => onProjectCount?.(undefined);
  }, [onProjectCount, loading, yearProjects.length]);
  const departments = [
    ...new Set(
      yearProjects.map((project) => project.department).filter(Boolean),
    ),
  ];
  const expenseFor = (projectId: string) =>
    expenses.filter((entry) => entry.id.startsWith(`pexp_${projectId}_`));
  const viewExpenseFor = (projectId: string) =>
    viewExpenses.filter((entry) => entry.id.startsWith(`pexp_${projectId}_`));
  const spent = (projectId: string) =>
    viewExpenseFor(projectId).reduce((sum, entry) => sum + entry.amount, 0);
  const yearExpenses = viewExpenses.filter((entry) =>
    yearProjects.some((project) => entry.id.startsWith(`pexp_${project.id}_`)),
  );
  const plannedTotal = yearProjects.reduce(
    (sum, project) => sum + projectBudget(project),
    0,
  );
  const spentTotal = yearExpenses.reduce((sum, entry) => sum + entry.amount, 0);
  const { date: fundReportDate, usage: categoryUsage } = projectFundUsage(
    yearReports,
    yearProjects.flatMap((project) =>
      project.activities.flatMap((activity) =>
        activity.allocations.map((allocation) => allocation.category),
      ),
    ),
    yearExpenses,
  );
  const visible = yearProjects.filter(
    (project) =>
      (!sourceFilter || viewExpenseFor(project.id).some(matchesSource)) &&
      (department === "ทั้งหมด" || department === project.department) &&
      (!ownerFilter || ownerFilter === project.owner) &&
      `${project.name} ${project.owner} ${project.department}`
        .toLocaleLowerCase("th")
        .includes(query.toLocaleLowerCase("th")),
  );
  const reportBalance = (
    date: string,
    category: string,
    account: ExpenseDraft["account"],
  ) => {
    const row = [...yearReports]
      .filter((report) => report.date <= date)
      .sort((a, b) => b.date.localeCompare(a.date))[0]
      ?.rows.find((item) => !item.group && item.name === category);
    return row
      ? account === "cash"
        ? row.cash
        : account === "bank"
          ? row.bank
          : account === "government"
            ? row.government
            : undefined
      : undefined;
  };
  const reportAmount = expenseDraft
    ? reportBalance(
        expenseDraft.date,
        expenseDraft.category,
        expenseDraft.account,
      )
    : undefined;
  const previousDraftExpense = expenses.find(
    (item) => item.id === editingExpenseId,
  );
  const currentReportBalance =
    reportAmount === undefined
      ? undefined
      : reportAmount +
        (previousDraftExpense &&
        previousDraftExpense.account === expenseDraft?.account &&
        previousDraftExpense.date === expenseDraft?.date
          ? previousDraftExpense.amount
          : 0);
  const enteredAmount = expenseDraft ? parseMoneyInput(expenseDraft.amount) : 0;
  const projectedBalance =
    currentReportBalance === undefined
      ? undefined
      : currentReportBalance -
        (Number.isFinite(enteredAmount) ? enteredAmount : 0);

  const persistProject = async (
    project: SchoolProject,
    projectExpenses: PreviewExpense[],
  ) => {
    if (demo) return project;
    if (!user) throw new Error("not_signed_in");
    try {
      const saved = await saveProject(
        user,
        project,
        projectExpenses,
        viewAsUid,
      );
      void quota.refresh();
      return saved;
    } catch (error) {
      if (
        axios.isAxiosError(error) &&
        error.response?.data?.error === "free_project_department_limit"
      )
        throw new Error(
          "แพ็กเกจฟรีบันทึกโครงการได้เพียง 1 ฝ่าย กรุณาอัปเกรดเพื่อใช้หลายฝ่าย",
          { cause: error },
        );
      throw error;
    }
  };
  const openEditor = (project?: SchoolProject) => {
    if (readOnly) return;
    setError("");
    setDraft(
      project
        ? structuredClone(project)
        : {
            id: newId(),
            fiscalYear,
            name: "",
            department: "",
            owner: "",
            activities: [],
          },
    );
  };
  useEffect(() => {
    const showStep = (event: Event) => {
      const detail = (event as CustomEvent<{ path: string; title: string }>)
        .detail;
      if (detail?.path !== "/finance/projects") return;
      setDraft(null);
      setExpenseDraft(null);
      const reportStep = [
        "จัดทำรายงานโครงการ",
        "เพิ่มภาพกิจกรรมในรายงาน",
        "บันทึกและส่งออกรายงาน",
      ].includes(detail.title);
      setReportTourTarget(
        (event as CustomEvent<{ target?: string }>).detail.target || "",
      );
      setSourceParams((current) => {
        const next = new URLSearchParams(current);
        next.delete("projectId");
        if (reportStep) {
          next.set("report", "1");
          next.set("projectId", tourProject.id);
        } else next.delete("report");
        return next;
      });

      if (
        ["ดูวงเงินรวม", "ค้นหาโครงการ", "เปิดรายละเอียดโครงการ"].includes(
          detail.title,
        )
      ) {
        setSelectedId("");
        setDepartment("ทั้งหมด");
        setOwnerFilter("");
        setQuery("");
      }
      if (
        detail.title === "เพิ่มโครงการหรือนำเข้า Excel" ||
        detail.title === "กำหนดวงเงินรายกิจกรรม"
      )
        openEditor(tourProject);
      if (
        detail.title === "ดูกิจกรรมและแหล่งเงิน" ||
        [
          "ตรวจรายการค่าใช้จ่าย",
          "จัดทำรายงานโครงการ",
          "เพิ่มภาพกิจกรรมในรายงาน",
          "บันทึกและส่งออกรายงาน",
        ].includes(detail.title)
      )
        setSelectedId(tourProject.id);
      if (detail.title === "เพิ่มค่าใช้จ่ายกิจกรรม") {
        setSelectedId(tourProject.id);
        setExpenseDraft({
          activityId: "tour-internet",
          allocationId: "tour-allocation",
          date: todayIso(),
          category: "เงินอุดหนุนค่าใช้จ่ายรายหัว",
          account: "bank",
          description: "ค่าอินเทอร์เน็ต",
          amount: "1,200.00",
          documentNo: "",
        });
      }
    };
    window.addEventListener("thaiteacher:tour-step", showStep);
    return () => window.removeEventListener("thaiteacher:tour-step", showStep);
  });
  useEffect(() => {
    if (tourActive) return;
    const reset = window.setTimeout(() => {
      if (selectedId === "tour-project") {
        setSelectedId("");
        setSourceParams((current) => {
          const next = new URLSearchParams(current);
          next.delete("report");
          next.delete("projectId");
          return next;
        });
      }
      if (draft?.id === "tour-project") setDraft(null);
      if (expenseDraft?.activityId === "tour-internet") setExpenseDraft(null);
    }, 0);
    return () => window.clearTimeout(reset);
  }, [tourActive, selectedId, draft?.id, expenseDraft?.activityId]);
  const saveDraft = async () => {
    if (readOnly) return;
    if (!draft) return;
    if (
      quota.free &&
      (!draft.department.trim() ||
        (quota.status?.department &&
          draft.department.trim() !== quota.status.department))
    ) {
      setError(
        `แพ็กเกจฟรีบันทึกโครงการได้ 1 ฝ่าย${quota.status?.department ? `: ${quota.status.department}` : " กรุณาระบุฝ่าย"}`,
      );
      return;
    }
    const nameError = projectNameError(draft.name);
    if (nameError) {
      setError(nameError);
      return;
    }
    if (
      draft.activities.some(
        (activity) =>
          !activity.name.trim() ||
          activity.allocations.some(
            (allocation) =>
              !Number.isFinite(allocation.budget) || allocation.budget < 0,
          ) ||
          new Set(
            activity.allocations
              .map((allocation) => allocation.category)
              .filter(Boolean),
          ).size !==
            activity.allocations.filter((allocation) => allocation.category)
              .length,
      )
    ) {
      setError(
        "กรอกชื่อกิจกรรมและวงเงินให้ถูกต้อง โดยไม่เลือกประเภทเงินซ้ำในกิจกรรมเดียวกัน",
      );
      return;
    }
    const recorded = expenseFor(draft.id);
    if (
      recorded.some(
        (entry) =>
          !draft.activities.some((activity) =>
            entry.id.startsWith(projectExpenseId(draft.id, activity.id)),
          ),
      )
    ) {
      setError("ลบกิจกรรมที่มีค่าใช้จ่ายแล้วไม่ได้");
      return;
    }
    if (
      recorded.some((entry) => {
        const activity = draft.activities.find((item) =>
          entry.id.startsWith(projectExpenseId(draft.id, item.id)),
        );
        const allocation = activity?.allocations.find(
          (item) => item.category === entry.category,
        );
        return (
          !allocation ||
          allocation.budget <
            recorded
              .filter(
                (item) =>
                  item.id.startsWith(
                    projectExpenseId(draft.id, activity!.id),
                  ) && item.category === entry.category,
              )
              .reduce((sum, item) => sum + item.amount, 0)
        );
      })
    ) {
      setError("ต้องคงแหล่งเงินและวงเงินของกิจกรรมที่มีค่าใช้จ่ายแล้ว");
      return;
    }
    setSaving(true);
    try {
      const saved = await persistProject(draft, recorded);
      setProjects((current) =>
        current.some((item) => item.id === saved.id)
          ? current.map((item) => (item.id === saved.id ? saved : item))
          : [...current, saved],
      );
      setSelectedId(draft.id);
      setDraft(null);
      setError("");
    } catch (cause) {
      setError(saveError(cause));
    } finally {
      setSaving(false);
    }
  };
  const removeProject = async (project: SchoolProject) => {
    if (readOnly) return;
    if (expenseFor(project.id).length) {
      setError("โครงการนี้มีค่าใช้จ่ายแล้ว จึงลบไม่ได้");
      return;
    }
    if (!window.confirm(`ลบ ${project.name} ?`)) return;
    setSaving(true);
    try {
      if (!demo) {
        if (!user) throw new Error("not_signed_in");
        await deleteRemoteProject(user, project, viewAsUid);
      }
      setProjects((current) =>
        current.filter((item) => item.id !== project.id),
      );
      setSelectedId("");
      setError("");
    } catch (cause) {
      setError(saveError(cause));
    } finally {
      setSaving(false);
    }
  };
  const readFile = async (file?: File) => {
    if (!file) return;
    try {
      setImportPreview(await readProjectWorkbook(file, fiscalYear));
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "อ่าน Excel ไม่สำเร็จ");
    }
    if (fileRef.current) fileRef.current.value = "";
  };
  const importProjects = async () => {
    if (!importPreview) return;
    const keys = new Set(
      projects.map((item) =>
        `${item.fiscalYear}|${item.department}|${item.name}`.toLocaleLowerCase(
          "th",
        ),
      ),
    );
    const added = importPreview.filter(
      (item) =>
        !keys.has(
          `${item.fiscalYear}|${item.department}|${item.name}`.toLocaleLowerCase(
            "th",
          ),
        ),
    );
    if (!added.length) {
      setError("โครงการจากไฟล์มีอยู่แล้วทั้งหมด");
      setImportPreview(null);
      return;
    }
    setSaving(true);
    try {
      for (const item of added) {
        const saved = await persistProject(item, []);
        setProjects((current) => [...current, saved]);
      }
      setImportPreview(null);
      setError("");
    } catch (cause) {
      setError(saveError(cause));
    } finally {
      setSaving(false);
    }
  };
  const saveExpense = async () => {
    if (readOnly) return;
    if (!selected || !expenseDraft) return;
    if (!expenseDraft.expenseType) {
      setError(
        "เลือกงบประมาณจำแนกตามรายจ่าย: ค่าตอบแทน ค่าใช้สอย หรือค่าวัสดุ",
      );
      return;
    }
    const amount = parseMoneyInput(expenseDraft.amount);
    if (
      !expenseDraft.activityId ||
      !expenseDraft.description.trim() ||
      !expenseDraft.category ||
      !expenseDraft.account ||
      !expenseDraft.date ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      setError("กรอกกิจกรรม วันที่ รายการ แหล่งเงิน และจำนวนเงินให้ครบ");
      return;
    }
    if (fiscalYearOf(expenseDraft.date) !== fiscalYear) {
      setError(`วันที่ต้องอยู่ในปีงบประมาณ ${fiscalYear}`);
      return;
    }
    const activity = selected.activities.find(
      (item) => item.id === expenseDraft.activityId,
    );
    const allocation = activity?.allocations.find(
      (item) => item.id === expenseDraft.allocationId,
    );
    if (!allocation) {
      setError("กิจกรรมนี้ยังไม่ได้กำหนดแหล่งเงินที่เลือก");
      return;
    }
    if (allocation.category && allocation.category !== expenseDraft.category) {
      setError("ประเภทเงินของกิจกรรมไม่ตรงกับรายการนี้");
      return;
    }
    if (
      activity!.allocations.some(
        (item) =>
          item.id !== allocation.id && item.category === expenseDraft.category,
      )
    ) {
      setError(
        "กิจกรรมนี้ใช้ประเภทเงินดังกล่าวอยู่แล้ว กรุณาเลือกแหล่งเงินที่ตรงกัน",
      );
      return;
    }
    const used = expenseFor(selected.id)
      .filter(
        (item) =>
          item.id !== editingExpenseId &&
          item.id.startsWith(projectExpenseId(selected.id, activity!.id)) &&
          item.category === expenseDraft.category,
      )
      .reduce((sum, item) => sum + item.amount, 0);
    if (used + amount > allocation.budget) {
      setError("ยอดจ่ายเกินวงเงินที่ตั้งไว้สำหรับแหล่งนี้");
      return;
    }
    const balance = reportBalance(
      expenseDraft.date,
      expenseDraft.category,
      expenseDraft.account,
    );
    const previous = editingExpenseId
      ? expenseFor(selected.id).find((item) => item.id === editingExpenseId)
      : undefined;
    const effectiveBalance =
      balance === undefined
        ? undefined
        : balance +
          (previous?.account === expenseDraft.account &&
          previous.date === expenseDraft.date
            ? previous.amount
            : 0);
    if (effectiveBalance === undefined || amount > effectiveBalance) {
      setError("ไม่พบแหล่งเงินหรือยอดคงเหลือในรายงานไม่พอจ่าย");
      return;
    }
    const pendingFile = expenseDraft.attachment?.pendingFile;
    const entry: PreviewExpense = {
      ...expenseDraft,
      account: expenseDraft.account as "cash" | "bank" | "government",
      id:
        editingExpenseId ||
        `${projectExpenseId(selected.id, expenseDraft.activityId)}${newId().slice(0, 8)}`,
      description: expenseDraft.description.trim(),
      amount,
      note: `กิจกรรม: ${selected.activities.find((item) => item.id === expenseDraft.activityId)?.name || ""} · ${expenseDraft.description.trim()}`,
      attachment: pendingFile ? previous?.attachment : expenseDraft.attachment,
    };
    const nextExpenses = editingExpenseId
      ? expenseFor(selected.id).map((item) =>
          item.id === editingExpenseId ? entry : item,
        )
      : [...expenseFor(selected.id), entry];
    setSaving(true);
    let firstSaved = false;
    let uploadedAttachment: ProjectAttachment | undefined;
    try {
      if (demo) updateDemoExpense(previous, entry);
      const result = demo
        ? { project: selected, expenses: nextExpenses }
        : await saveProjectExpense(user!, selected, entry, viewAsUid);
      const saved = result.project;
      firstSaved = true;
      setProjects((current) =>
        current.map((item) => (item.id === saved.id ? saved : item)),
      );
      setExpenses((current) => [
        ...current.filter(
          (item) => !item.id.startsWith(`pexp_${selected.id}_`),
        ),
        ...result.expenses,
      ]);
      if (pendingFile && !demo && user) {
        uploadedAttachment = await uploadProjectAttachment(
          user,
          selected.id,
          entry.id,
          pendingFile,
          viewAsUid,
        );
        const attachmentResult = await saveProjectExpense(
          user,
          saved,
          { ...entry, attachment: uploadedAttachment },
          viewAsUid,
        );
        const savedWithAttachment = attachmentResult.project;
        uploadedAttachment = undefined;
        setProjects((current) =>
          current.map((item) =>
            item.id === savedWithAttachment.id ? savedWithAttachment : item,
          ),
        );
        setExpenses((current) => [
          ...current.filter(
            (item) => !item.id.startsWith(`pexp_${selected.id}_`),
          ),
          ...attachmentResult.expenses,
        ]);
      } else if (pendingFile && demo) {
        const withAttachment = nextExpenses.map((item) =>
          item.id === entry.id
            ? { ...item, attachment: expenseDraft.attachment }
            : item,
        );
        setExpenses((current) => [
          ...current.filter(
            (item) => !item.id.startsWith(`pexp_${selected.id}_`),
          ),
          ...withAttachment,
        ]);
      }
      if (
        !demo &&
        user &&
        previous?.attachment?.file &&
        previous.attachment.file !==
          (pendingFile ? undefined : entry.attachment?.file)
      ) {
        void deleteProjectAttachment(
          user,
          selected.id,
          previous.id,
          previous.attachment,
          viewAsUid,
        ).catch(() => {});
      }
      setExpenseDraft(null);
      setEditingExpenseId(null);
      setError("");
      window.dispatchEvent(new Event("finance-report-changed"));
      window.dispatchEvent(new Event("project-expenses-changed"));
    } catch (cause) {
      if (uploadedAttachment && user)
        void deleteProjectAttachment(
          user,
          selected.id,
          entry.id,
          uploadedAttachment,
          viewAsUid,
        ).catch(() => {});
      setError(
        firstSaved
          ? "บันทึกค่าใช้จ่ายแล้ว แต่แนบไฟล์ไม่สำเร็จ กรุณาแก้ไขรายการเพื่อลองใหม่"
          : saveError(cause),
      );
      if (firstSaved) {
        setExpenseDraft(null);
        setEditingExpenseId(null);
        window.dispatchEvent(new Event("finance-report-changed"));
        window.dispatchEvent(new Event("project-expenses-changed"));
      }
    } finally {
      setSaving(false);
    }
  };
  const attachExpenseFile = async (file?: File) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError("ไฟล์แนบต้องไม่เกิน 10 MB");
      return;
    }
    if (!/\.(pdf|png|jpe?g|webp|docx?|xlsx?)$/i.test(file.name)) {
      setError("รองรับ PDF รูปภาพ Word และ Excel เท่านั้น");
      return;
    }
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("อ่านไฟล์แนบไม่สำเร็จ"));
        reader.readAsDataURL(file);
      });
      setExpenseDraft((current) =>
        current
          ? {
              ...current,
              attachment: { name: file.name, dataUrl, pendingFile: file },
            }
          : null,
      );
      setError("");
    } catch {
      setError("อ่านไฟล์แนบไม่สำเร็จ");
    }
  };
  const removeExpense = async (entry: PreviewExpense) => {
    if (readOnly) return;
    if (!selected || !window.confirm("ลบรายการค่าใช้จ่ายนี้?")) return;
    setSaving(true);
    try {
      if (demo) updateDemoExpense(entry);
      const saved = demo
        ? selected
        : await removeProjectExpense(user!, selected, entry.id, viewAsUid);
      setProjects((current) =>
        current.map((item) => (item.id === saved.id ? saved : item)),
      );
      setExpenses((current) => current.filter((item) => item.id !== entry.id));
      window.dispatchEvent(new Event("finance-report-changed"));
      window.dispatchEvent(new Event("project-expenses-changed"));
      if (!demo && user && entry.attachment?.file)
        void deleteProjectAttachment(
          user,
          selected.id,
          entry.id,
          entry.attachment,
          viewAsUid,
        ).catch(() => {});
      setError("");
    } catch (cause) {
      setError(saveError(cause));
    } finally {
      setSaving(false);
    }
  };
  const openExpenseAttachment = async (entry: PreviewExpense) => {
    if (!selected || !entry.attachment) return;
    try {
      if (entry.attachment.dataUrl) {
        const link = document.createElement("a");
        link.href = entry.attachment.dataUrl;
        link.download = entry.attachment.name;
        link.click();
      } else if (user)
        await downloadProjectAttachment(
          user,
          selected.id,
          entry.id,
          entry.attachment,
          viewAsUid,
        );
    } catch {
      setError("ดาวน์โหลดเอกสารแนบไม่สำเร็จ");
    }
  };

  if (loading) return <PageSkeleton />;

  if (reportOpen && selected)
    return (
      <Suspense fallback={<DocumentSkeleton label="กำลังเปิดรายงานโครงการ…" />}>
        <ProjectReportPage
          tourTarget={tourActive ? reportTourTarget : undefined}
          key={selected.id}
          project={selected}
          school={school}
          choiceProjects={projects}
          provinceStorageKey={`school-project-report-province:${schoolKey}`}
          defaultProvince={
            projects.find((item) => item.report?.province?.trim())?.report
              ?.province
          }
          expenses={expenseFor(selected.id)}
          readOnly={readOnly || tourActive}
          onClose={() => setReportOpen(false)}
          onSave={async (details) => {
            if (readOnly)
              throw new Error("แพ็กเกจหมดอายุ กรุณาต่ออายุเพื่อบันทึก");
            const saved = await persistProject(
              { ...selected, report: details },
              expenseFor(selected.id),
            );
            setProjects((current) =>
              current.map((item) => (item.id === saved.id ? saved : item)),
            );
          }}
        />
      </Suspense>
    );

  return (
    <div className="space-y-5 text-slate-900 dark:text-slate-100">
      {error && (
        <p
          role="alert"
          className={`${draft || expenseDraft || importPreview ? "fixed left-1/2 top-4 z-[70] w-[min(95vw,40rem)] -translate-x-1/2 shadow-xl" : ""} rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200`}
        >
          {error}
        </p>
      )}
      {sourceFilter && (
        <div className="rounded-xl border border-blue-300 bg-blue-50 p-4 text-sm text-blue-900 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200">
          <p>
            รายการโครงการที่เชื่อมจากรายงานวันที่ {sourceDate || "ทุกวัน"} ·{" "}
            {sourceCategory || "ทุกประเภทเงิน"}
          </p>
          <p className="mt-1 text-xs">
            แสดงรายการที่ตรงกับวันที่และประเภทเงิน
            หากรายการถูกลบแล้วจะไม่พบต้นทางเดิม
          </p>
          <button
            type="button"
            className="mt-2 font-semibold underline"
            onClick={() => {
              setSourceParams({});
              setSelectedId("");
            }}
          >
            แสดงทุกโครงการ
          </button>
        </div>
      )}
      {selected ? (
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId("");
                      const next = new URLSearchParams(sourceParams);
                      next.delete("projectId");
                      setSourceParams(next);
                    }}
                    aria-label="กลับรายการโครงการ"
                    title="กลับรายการโครงการ"
                    className="grid size-10 shrink-0 place-items-center rounded-xl border border-slate-200 text-blue-600 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-300 dark:hover:bg-slate-800"
                  >
                    <ArrowLeft size={18} />
                  </button>
                  <div className="min-w-0">
                    <p className="text-xs text-blue-600 dark:text-blue-400">
                      {selected.department || "ไม่ระบุฝ่าย"}
                    </p>
                    <h3 className="break-words text-lg font-bold">
                      {selected.name}
                    </h3>
                  </div>
                </div>
              </div>
              <div
                data-project-actions
                className="grid w-full grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,0.85fr)] items-center gap-2 [&>button]:min-w-0 [&>button]:gap-1 [&>button]:whitespace-nowrap [&>button]:px-1.5 [&>button]:text-[11px] [&>button>svg]:size-3.5 md:flex md:w-auto md:[&>button]:gap-2 md:[&>button]:px-4 md:[&>button]:text-sm md:[&>button>svg]:size-4"
              >
                <button
                  data-tour="project-report-button"
                  type="button"
                  onClick={() => setReportOpen(true)}
                  className={`${button} border border-blue-200 text-blue-700 dark:border-blue-900 dark:text-blue-300`}
                >
                  <FileText size={16} />
                  รายงานโครงการ
                </button>
                <button
                  type="button"
                  title={
                    readOnly
                      ? "แพ็กเกจหมดอายุ กรุณาต่ออายุเพื่อใช้งาน"
                      : undefined
                  }
                  disabled={readOnly}
                  onClick={() => openEditor(selected)}
                  className={`${button} border border-slate-200 dark:border-slate-700`}
                >
                  <Pencil size={16} />
                  แก้ไข
                </button>
                <button
                  type="button"
                  title={
                    readOnly
                      ? "แพ็กเกจหมดอายุ กรุณาต่ออายุเพื่อใช้งาน"
                      : undefined
                  }
                  disabled={readOnly}
                  onClick={() => void removeProject(selected)}
                  className={`${button} border border-rose-200 text-rose-600 dark:border-rose-900`}
                >
                  <Trash2 size={16} />
                  ลบ
                </button>
              </div>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {[
                ["วงเงิน", projectBudget(selected)],
                ["ใช้จ่ายแล้ว", spent(selected.id)],
                ["คงเหลือตามแผน", projectBudget(selected) - spent(selected.id)],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-xl bg-blue-50 px-3 py-2 dark:bg-blue-950/40"
                >
                  <p className="text-sm text-slate-500">{label}</p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums">
                    {money(Number(value))} บาท
                  </p>
                </div>
              ))}
            </div>
          </section>
          <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1">
                <h4 data-tour="project-activities" className="font-bold">
                  กิจกรรมและแหล่งเงิน
                </h4>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  ผู้รับผิดชอบ: {selected.owner || "ยังไม่ระบุ"}
                </p>
              </div>
              <button
                type="button"
                title={
                  readOnly
                    ? "แพ็กเกจหมดอายุ กรุณาต่ออายุเพื่อใช้งาน"
                    : undefined
                }
                disabled={readOnly}
                onClick={() => openEditor(selected)}
                className="text-sm font-semibold text-blue-600"
              >
                + เพิ่มกิจกรรม
              </button>
            </div>
            <div className="mt-3 space-y-4">
              {selected.activities.map((activity, index) => {
                const entries = viewExpenseFor(selected.id).filter(
                  (entry) =>
                    (entry.activityId === activity.id ||
                      entry.id.startsWith(
                        projectExpenseId(selected.id, activity.id),
                      )) &&
                    (!sourceFilter || matchesSource(entry)),
                );
                return (
                  <ActivityBalanceCard
                    key={activity.id}
                    activity={activity}
                    spentForSource={(category) =>
                      viewExpenseFor(selected.id)
                        .filter(
                          (entry) =>
                            entry.id.startsWith(
                              projectExpenseId(selected.id, activity.id),
                            ) && entry.category === category,
                        )
                        .reduce((sum, entry) => sum + entry.amount, 0)
                    }
                    actions={
                      <button
                        type="button"
                        aria-label={`เพิ่มค่าใช้จ่าย ${activity.name}`}
                        title={
                          readOnly
                            ? "แพ็กเกจหมดอายุ กรุณาต่ออายุเพื่อใช้งาน"
                            : !activity.allocations.length
                              ? "กำหนดแหล่งเงินของกิจกรรมก่อนเพิ่มค่าใช้จ่าย"
                              : undefined
                        }
                        disabled={
                          readOnly || !activity.allocations.length || saving
                        }
                        onClick={() => {
                          setEditingExpenseId(null);
                          setExpenseDraft({
                            activityId: activity.id,
                            date:
                              !demo && fiscalYear === currentFiscalYear()
                                ? todayIso()
                                : [...yearReports].sort((a, b) =>
                                    b.date.localeCompare(a.date),
                                  )[0]?.date ||
                                  firstDayOfFiscalYear(fiscalYear),
                            allocationId: activity.allocations[0].id,
                            category: activity.allocations[0].category,
                            description: "",
                            amount: "",
                            documentNo: "",
                            account: "",
                          });
                        }}
                        className={`${button} shrink-0 bg-blue-600 text-white disabled:opacity-40`}
                      >
                        <Plus size={16} />
                        เพิ่มค่าใช้จ่าย
                      </button>
                    }
                  >
                    <details
                      open={entries.length > 0}
                      className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-700"
                    >
                      <summary
                        data-tour={
                          index === 0 ? "project-expense-list" : undefined
                        }
                        className="cursor-pointer text-sm font-semibold text-slate-700 dark:text-slate-200"
                      >
                        ค่าใช้จ่าย {entries.length} รายการ · รวม{" "}
                        {money(
                          entries.reduce((sum, entry) => sum + entry.amount, 0),
                        )}{" "}
                        บาท
                      </summary>
                      {entries.length ? (
                        entries.map((entry) => (
                          <div
                            key={entry.id}
                            data-project-expense
                            className="mt-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <span className="text-xs text-slate-500">
                                {entry.date}
                              </span>
                              <strong className="shrink-0 whitespace-nowrap tabular-nums text-rose-600 dark:text-rose-400">
                                − {money(entry.amount)} บาท
                              </strong>
                            </div>
                            <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-start md:justify-between md:gap-x-4 md:gap-y-1">
                              <div className="w-full min-w-0 md:w-auto md:flex-1">
                                <p className="mt-2 break-words font-semibold">
                                  {entry.description}
                                  <span className="ml-2 inline-block rounded-lg bg-violet-50 px-2 py-1 text-xs font-medium text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                                    {expenseTypeLabel(entry.expenseType)}
                                  </span>
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                  {entry.category} ·{" "}
                                  {entry.account === "cash"
                                    ? "เงินสด"
                                    : entry.account === "bank"
                                      ? "เงินฝากธนาคาร"
                                      : entry.account === "government"
                                        ? "เงินฝากส่วนราชการผู้เบิก"
                                        : "ยังไม่เชื่อมทะเบียนรายจ่าย · กดแก้ไขเพื่อเลือกช่องทาง"}
                                </p>
                              </div>
                              <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-slate-200 pt-3 dark:border-slate-700 md:ml-auto md:w-auto md:justify-end md:border-0 md:pt-0">
                                <div className="min-w-0 text-right">
                                  <TransactionAuthorLine
                                    entry={entry}
                                    viewAsUid={viewAsUid}
                                  />
                                </div>
                                <div className="flex shrink-0 gap-2">
                                  <button
                                    type="button"
                                    title={
                                      readOnly
                                        ? "แพ็กเกจหมดอายุ กรุณาต่ออายุเพื่อใช้งาน"
                                        : undefined
                                    }
                                    disabled={
                                      readOnly || entry.id.endsWith("_preview")
                                    }
                                    onClick={() => {
                                      setEditingExpenseId(entry.id);
                                      setExpenseDraft({
                                        activityId: entry.activityId,
                                        allocationId: entry.allocationId,
                                        date: entry.date,
                                        category: entry.category,
                                        account: entry.account || "",
                                        description: entry.description,
                                        expenseType: entry.expenseType,
                                        amount: money(entry.amount),
                                        documentNo: entry.documentNo,
                                        attachment: entry.attachment,
                                      });
                                      setError("");
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-blue-600 disabled:opacity-40 dark:border-slate-700"
                                  >
                                    <Pencil size={14} />
                                    แก้ไข
                                  </button>
                                  <button
                                    type="button"
                                    title={
                                      readOnly
                                        ? "แพ็กเกจหมดอายุ กรุณาต่ออายุเพื่อใช้งาน"
                                        : undefined
                                    }
                                    disabled={
                                      readOnly ||
                                      saving ||
                                      entry.id.endsWith("_preview")
                                    }
                                    onClick={() => void removeExpense(entry)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 disabled:opacity-40 dark:border-rose-900"
                                  >
                                    <Trash2 size={14} />
                                    ลบ
                                  </button>
                                </div>
                              </div>
                            </div>
                            {entry.attachment && (
                              <div className="mt-2">
                                {entry.attachment && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void openExpenseAttachment(entry)
                                    }
                                    className="inline-flex min-w-0 items-center gap-1 text-xs font-semibold text-blue-600"
                                  >
                                    <Paperclip size={14} />
                                    <span className="max-w-44 truncate">
                                      {entry.attachment.name}
                                    </span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        ))
                      ) : (
                        <p className="mt-3 text-sm text-slate-500">
                          {sourceFilter
                            ? "ไม่พบค่าใช้จ่ายต้นทางที่ตรงกับวันที่และประเภทเงิน"
                            : "ยังไม่มีค่าใช้จ่ายในกิจกรรมนี้"}
                        </p>
                      )}
                    </details>
                  </ActivityBalanceCard>
                );
              })}
              {!selected.activities.length && (
                <p className="text-sm text-slate-500">ยังไม่มีกิจกรรม</p>
              )}
            </div>
          </section>
        </div>
      ) : (
        <>
          <section
            aria-label="สรุปงบโครงการ"
            className="grid gap-3 sm:grid-cols-3"
          >
            {[
              [
                "วงเงินตามแผน",
                plannedTotal,
                "border-blue-500 dark:border-t-blue-500",
                "text-blue-600 dark:text-blue-300",
              ],
              [
                "ใช้จ่ายแล้ว",
                spentTotal,
                "border-rose-400 dark:border-t-rose-400",
                "text-rose-600 dark:text-rose-300",
              ],
              [
                "คงเหลือตามแผน",
                plannedTotal - spentTotal,
                "border-emerald-400 dark:border-t-emerald-400",
                "text-emerald-700 dark:text-emerald-300",
              ],
            ].map(([label, value, border, color], index) => (
              <div
                key={label}
                data-tour={index === 0 ? "project-summary" : undefined}
                className={`min-w-0 rounded-2xl border border-slate-200 border-t-4 ${border} bg-white p-4 dark:border-slate-800 dark:bg-slate-900`}
              >
                <p className="text-sm text-slate-500">{label}</p>
                <p
                  className={`mt-2 text-xl font-bold tabular-nums sm:text-2xl ${color}`}
                >
                  {money(Number(value))}{" "}
                  <span className="text-sm font-medium">บาท</span>
                </p>
              </div>
            ))}
          </section>
          <details className="group rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-blue-500 [&::-webkit-details-marker]:hidden">
              <span className="font-bold">ใช้จ่ายจากประเภทเงิน</span>
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 dark:text-blue-300">
                <span className="group-open:hidden">ดูรายละเอียด</span>
                <span className="hidden group-open:inline">ย่อรายละเอียด</span>
                <ChevronDown
                  size={18}
                  className="transition-transform group-open:rotate-180"
                />
              </span>
            </summary>
            <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
              <div className="flex justify-end">
                <label className="flex items-center gap-2 text-sm text-slate-500">
                  รูปแบบ
                  <select
                    aria-label="รูปแบบแดชบอร์ดการใช้จ่าย"
                    value={spendingView}
                    onChange={(e) => setSpendingView(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <option value="departments">แยกตามฝ่าย</option>
                    <option value="funds">รายละเอียดประเภทเงิน</option>
                  </select>
                </label>
              </div>
              {spendingView === "departments" ? (
                <DepartmentSpendingDashboard
                  projects={yearProjects}
                  expenses={yearExpenses}
                />
              ) : (
                <div>
                  <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
                    <p className="text-xs text-slate-500">
                      {fundReportDate
                        ? `อ้างอิงรายงานเงินคงเหลือประจำวันที่ ${thaiDate(fundReportDate)}`
                        : "ยังไม่มีรายงานเงินคงเหลือประจำวัน"}
                    </p>
                    {categoryUsage.length ? (
                      <div className="mt-3 grid gap-3 lg:grid-cols-2">
                        {categoryUsage.map(
                          ({
                            category,
                            total,
                            spent,
                            remaining,
                            usedPercent,
                          }) => (
                            <div
                              key={category}
                              className="min-w-0 rounded-xl bg-slate-50 px-4 py-4 dark:bg-slate-800"
                            >
                              <p className="font-semibold" title={category}>
                                {category}
                              </p>
                              {remaining === null ? (
                                <p className="mt-3 text-sm text-slate-500">
                                  ไม่พบประเภทเงินนี้ในรายงานล่าสุด
                                </p>
                              ) : (
                                <>
                                  <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
                                    <span className="text-sm text-slate-500">
                                      คงเหลือในรายงาน
                                    </span>
                                    <strong className="text-xl tabular-nums text-emerald-700 dark:text-emerald-300">
                                      {money(remaining)}{" "}
                                      <span className="text-sm font-medium">
                                        บาท
                                      </span>
                                    </strong>
                                  </div>
                                  <div className="mt-3 grid gap-1 text-sm tabular-nums sm:grid-cols-2">
                                    <span className="font-semibold text-rose-600 dark:text-rose-300">
                                      ใช้ในโครงการ {usedPercent.toFixed(1)}%{" "}
                                      <span className="font-normal">
                                        ({money(spent)} บาท)
                                      </span>
                                    </span>
                                    <span className="font-semibold text-emerald-700 dark:text-emerald-300 sm:text-right">
                                      เหลือ{" "}
                                      {total && total > 0
                                        ? Math.max(
                                            0,
                                            (remaining / total) * 100,
                                          ).toFixed(1)
                                        : "0.0"}
                                      %
                                    </span>
                                  </div>
                                  <div
                                    role="meter"
                                    aria-label={`${category} ใช้ในโครงการ`}
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    aria-valuenow={Math.min(
                                      100,
                                      Math.max(0, usedPercent),
                                    )}
                                    aria-valuetext={`ใช้ในโครงการ ${usedPercent.toFixed(1)}% คงเหลือ ${money(remaining)} บาท`}
                                    className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-emerald-400 dark:bg-emerald-600"
                                  >
                                    <div
                                      className="h-full bg-rose-500 transition-[width]"
                                      style={{
                                        width: `${Math.min(100, Math.max(0, usedPercent))}%`,
                                      }}
                                    />
                                  </div>
                                  <p className="mt-2 text-xs text-slate-500">
                                    ยอดอ้างอิง {money(total || 0)} บาท =
                                    คงเหลือล่าสุด + ใช้ในโครงการถึงวันที่รายงาน
                                  </p>
                                </>
                              )}
                            </div>
                          ),
                        )}
                      </div>
                    ) : (
                      <p className="mt-3 text-sm text-slate-500">
                        ยังไม่มีประเภทเงินที่ใช้ในโครงการ
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </details>
          <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 md:grid-cols-2 xl:grid-cols-[minmax(8rem,11rem)_minmax(10rem,14rem)_minmax(10rem,1fr)_auto]">
            <label className="relative min-w-0">
              <span className="absolute -top-2 left-3 z-10 rounded px-1 text-xs font-medium leading-4 bg-white text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                ฝ่าย / กลุ่มงาน
              </span>
              <select
                data-tour="project-filter"
                aria-label="เลือกฝ่าย"
                value={department}
                onChange={(event) => setDepartment(event.target.value)}
                className="min-w-0 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-700 dark:bg-slate-800"
              >
                <option>ทั้งหมด</option>
                {departments.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="relative min-w-0">
              <span className="absolute -top-2 left-3 z-10 rounded px-1 text-xs font-medium leading-4 bg-white text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                ผู้รับผิดชอบโครงการ
              </span>
              <select
                aria-label="ผู้รับผิดชอบโครงการ"
                value={ownerFilter}
                onChange={(event) => setOwnerFilter(event.target.value)}
                className="min-w-0 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">ผู้รับผิดชอบทั้งหมด</option>
                {[
                  ...new Set(
                    yearProjects
                      .map((project) => project.owner)
                      .filter(Boolean),
                  ),
                ]
                  .sort((a, b) => a.localeCompare(b, "th"))
                  .map((owner) => (
                    <option key={owner} value={owner}>
                      {owner}
                    </option>
                  ))}
              </select>
            </label>
            <div className="relative flex min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-800">
              <span className="absolute -top-2 left-3 z-10 rounded bg-white px-1 text-xs font-medium leading-4 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                ค้นหาโครงการ
              </span>
              <Search size={18} className="shrink-0 text-slate-400" />
              <input
                aria-label="ค้นหาโครงการ"
                ref={searchRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="ค้นหาโครงการหรือผู้รับผิดชอบ"
                className="w-full min-w-0 bg-transparent py-2.5 outline-none focus-visible:!outline-none"
              />
              {query && (
                <button
                  type="button"
                  aria-label="ล้างคำค้นโครงการ"
                  onClick={() => {
                    setQuery("");
                    searchRef.current?.focus();
                  }}
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-500 dark:text-slate-300"
                >
                  <X size={18} />
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={(event) => void readFile(event.target.files?.[0])}
              />
              <button
                type="button"
                title={
                  readOnly
                    ? "แพ็กเกจหมดอายุ กรุณาต่ออายุเพื่อใช้งาน"
                    : undefined
                }
                disabled={readOnly}
                onClick={() => fileRef.current?.click()}
                className={`${button} border border-blue-200 text-blue-700 dark:border-blue-900 dark:text-blue-300`}
              >
                <FileSpreadsheet size={17} />
                นำเข้า Excel
              </button>
              <button
                type="button"
                data-tour="project-create"
                title={
                  readOnly
                    ? "แพ็กเกจหมดอายุ กรุณาต่ออายุเพื่อใช้งาน"
                    : undefined
                }
                disabled={readOnly}
                onClick={() => openEditor()}
                className={`${button} bg-blue-600 text-white`}
              >
                <Plus size={17} />
                เพิ่มโครงการ
              </button>
            </div>
          </section>
          <section
            className={
              isMobile
                ? "tt-project-list"
                : "overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            }
          >
            {visible.length ? (
              visible.map((project) =>
                isMobile ? (
                  <div
                    key={project.id}
                    data-tour={
                      project.id === visible[0]?.id ? "project-open" : undefined
                    }
                  >
                    <ProjectFinanceCard
                      title={project.name}
                      department={project.department || "ไม่ระบุฝ่าย"}
                      responsible={project.owner || "ยังไม่ระบุผู้รับผิดชอบ"}
                      activityCount={project.activities.length}
                      budget={projectBudget(project)}
                      spent={spent(project.id)}
                      remaining={projectBudget(project) - spent(project.id)}
                      onClick={() => setSelectedId(project.id)}
                    />
                  </div>
                ) : (
                  <button
                    key={project.id}
                    data-tour={
                      project.id === visible[0]?.id ? "project-open" : undefined
                    }
                    type="button"
                    onClick={() => setSelectedId(project.id)}
                    className="grid w-full gap-2 border-b border-slate-100 p-4 text-left hover:bg-blue-50 dark:border-slate-800 dark:hover:bg-blue-950/30 lg:grid-cols-[minmax(0,1fr)_7rem_16rem] lg:items-center"
                  >
                    <div>
                      <p className="font-semibold">{project.name}</p>
                      <p className="mt-1 text-sm text-slate-500">
                        {project.department || "ไม่ระบุฝ่าย"} ·{" "}
                        {project.owner || "ยังไม่ระบุผู้รับผิดชอบ"}
                      </p>
                    </div>
                    <span className="text-sm text-slate-500">
                      {project.activities.length} กิจกรรม
                    </span>
                    <span className="lg:text-right">
                      <strong className="block tabular-nums text-blue-700 dark:text-blue-300">
                        วงเงิน {money(projectBudget(project))} บาท
                      </strong>
                      <small className="mt-1 block text-slate-500">
                        ใช้แล้ว {money(spent(project.id))} · คงเหลือ{" "}
                        {money(projectBudget(project) - spent(project.id))} บาท
                      </small>
                    </span>
                  </button>
                ),
              )
            ) : (
              <p className="p-10 text-center text-slate-500">
                {yearProjects.length
                  ? "ไม่พบโครงการ"
                  : "ยังไม่มีโครงการ เพิ่มเองหรือนำเข้า Excel ได้เลย"}
              </p>
            )}
          </section>
        </>
      )}
      {draft && (
        <ProjectEditor
          key={`${scope}:${school}`}
          departments={projects.map((project) => project.department)}
          owners={projects.map((project) => project.owner)}
          optionsKey={`school-project-options:${school}`}
          draft={draft}
          categories={categories}
          onChange={setDraft}
          onClose={() => setDraft(null)}
          onSave={saveDraft}
          demo={demo}
          saving={saving}
          tutorialPreview={tourActive && draft.id === "tour-project"}
          isEditing={projects.some((item) => item.id === draft.id)}
          hasExpense={(activityId) =>
            expenses.some((entry) =>
              entry.id.startsWith(projectExpenseId(draft.id, activityId)),
            )
          }
        />
      )}
      {importPreview && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 grid place-items-end bg-slate-950/60 sm:place-items-center sm:p-4">
            <section
              role="dialog"
              aria-modal="true"
              aria-label="ตรวจรายการก่อนนำเข้า"
              className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5 dark:bg-slate-900 sm:rounded-3xl sm:p-7"
            >
              <h3 className="text-xl font-bold">ตรวจโครงการก่อนนำเข้า</h3>
              <p className="mt-2 text-sm text-slate-500">
                พบ {importPreview.length} โครงการ · ชื่อซ้ำในฝ่ายเดียวกันจะข้าม
                · เลือกแหล่งเงินจริงภายหลัง
              </p>
              <div className="mt-4 max-h-[50dvh] divide-y overflow-y-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
                {importPreview.map((item) => (
                  <div
                    key={item.id}
                    className="flex justify-between gap-3 p-3 text-sm"
                  >
                    <span>
                      {item.name}
                      <small className="block text-slate-500">
                        {item.department}
                      </small>
                    </span>
                    <strong className="tabular-nums">
                      {money(projectBudget(item))}
                    </strong>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setImportPreview(null)}
                  className={`${button} border border-slate-200`}
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={() => void importProjects()}
                  className={`${button} bg-blue-600 text-white disabled:opacity-40`}
                >
                  {demo ? "นำเข้าในตัวอย่าง" : "นำเข้าโครงการ"}
                </button>
              </div>
            </section>
          </div>
        </ModalPortal>
      )}
      {expenseDraft && selected && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 grid place-items-end bg-slate-950/60 sm:place-items-center sm:p-4">
            <section
              data-tour="tour-active-modal"
              role="dialog"
              aria-modal="true"
              aria-label={
                editingExpenseId ? "แก้ไขค่าใช้จ่าย" : "เพิ่มค่าใช้จ่าย"
              }
              className="flex max-h-[100dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white dark:bg-slate-900 sm:max-h-[92dvh] sm:max-w-4xl sm:rounded-3xl"
            >
              <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 p-4 dark:border-slate-700 sm:px-6">
                <h3 className="min-w-0 break-words text-xl font-bold">
                  {editingExpenseId
                    ? "แก้ไขค่าใช้จ่ายกิจกรรม"
                    : "เพิ่มค่าใช้จ่ายกิจกรรม"}{" "}
                  · {expenseActivity?.name || "ไม่พบกิจกรรม"}
                </h3>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setExpenseDraft(null);
                    setEditingExpenseId(null);
                    setError("");
                  }}
                  className={`${button} shrink-0 border border-slate-200 dark:border-slate-700`}
                >
                  <X size={17} />
                  ปิด
                </button>
              </div>
              <div
                data-expense-form-body
                className="min-h-0 overflow-y-auto p-4 sm:px-6"
              >
                <div className="grid gap-x-5 gap-y-3 md:grid-cols-2">
                  <label className="block min-w-0">
                    วันที่
                    <div className="mt-1">
                      <ThaiDatePicker
                        fullWidth
                        value={expenseDraft.date}
                        onChange={(date) =>
                          setExpenseDraft({ ...expenseDraft, date })
                        }
                      />
                    </div>
                  </label>
                  <label
                    data-tour="project-expense-amount"
                    className="block min-w-0"
                  >
                    จำนวนเงิน
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      aria-label="จำนวนเงิน"
                      value={expenseDraft.amount}
                      onChange={(event) =>
                        setExpenseDraft({
                          ...expenseDraft,
                          amount: formatMoneyInput(event.target.value),
                        })
                      }
                      className={input}
                    />
                  </label>
                  <label className="block min-w-0">
                    จ่ายจากแหล่งเงิน
                    <select
                      value={expenseDraft.allocationId}
                      onChange={(event) => {
                        const allocation = expenseActivity?.allocations.find(
                          (item) => item.id === event.target.value,
                        );
                        setExpenseDraft({
                          ...expenseDraft,
                          allocationId: event.target.value,
                          category: allocation?.category || "",
                        });
                      }}
                      className={input}
                    >
                      {expenseActivity?.allocations.map((allocation) => (
                        <option key={allocation.id} value={allocation.id}>
                          {allocation.category ||
                            allocation.sourceLabel ||
                            "ยังไม่เลือกประเภทเงิน"}{" "}
                          · {money(allocation.budget)} บาท
                        </option>
                      ))}
                    </select>
                  </label>
                  {expenseAllocation && !expenseAllocation.category && (
                    <label className="block min-w-0">
                      ประเภทเงินในรายงาน
                      <select
                        value={expenseDraft.category}
                        onChange={(event) =>
                          setExpenseDraft({
                            ...expenseDraft,
                            category: event.target.value,
                          })
                        }
                        className={input}
                      >
                        <option value="">เลือกประเภทเงิน</option>
                        {categories.map((category) => (
                          <option key={category} value={category}>
                            {category}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label className="block min-w-0">
                    จ่ายจากช่องทาง
                    <select
                      value={expenseDraft.account}
                      onChange={(event) =>
                        setExpenseDraft({
                          ...expenseDraft,
                          account: event.target
                            .value as ExpenseDraft["account"],
                        })
                      }
                      className={input}
                    >
                      <option value="">เลือกช่องทางที่หักยอด</option>
                      <option value="cash">เงินสด</option>
                      <option value="bank">เงินฝากธนาคาร</option>
                      <option value="government">
                        เงินฝากส่วนราชการผู้เบิก
                      </option>
                    </select>
                  </label>
                  <label className="block min-w-0 md:col-span-2">
                    งบประมาณจำแนกตามรายจ่าย
                    <select
                      aria-label="งบประมาณจำแนกตามรายจ่าย"
                      value={expenseDraft.expenseType || ""}
                      onChange={(event) =>
                        setExpenseDraft({
                          ...expenseDraft,
                          expenseType:
                            (event.target.value as ExpenseType) || undefined,
                        })
                      }
                      className={input}
                      required
                    >
                      <option value="" disabled>
                        เลือกประเภทรายจ่าย
                      </option>
                      {expenseTypes.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block min-w-0">
                    รายการค่าใช้จ่าย
                    <input
                      value={expenseDraft.description}
                      onChange={(event) =>
                        setExpenseDraft({
                          ...expenseDraft,
                          description: event.target.value,
                        })
                      }
                      className={input}
                    />
                  </label>
                  <label className="block min-w-0">
                    เลขที่เอกสาร (ถ้ามี)
                    <input
                      value={expenseDraft.documentNo}
                      onChange={(event) =>
                        setExpenseDraft({
                          ...expenseDraft,
                          documentNo: event.target.value,
                        })
                      }
                      className={input}
                    />
                  </label>
                  <div className="min-w-0 md:col-span-2">
                    <label className="block text-sm font-semibold">
                      เอกสารแนบ (ถ้ามี)
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx"
                        onChange={(event) => {
                          void attachExpenseFile(event.target.files?.[0]);
                          event.target.value = "";
                        }}
                        className={`${input} text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:font-semibold file:text-blue-700 dark:file:bg-blue-950 dark:file:text-blue-200`}
                      />
                    </label>
                    {expenseDraft.attachment && (
                      <div className="mt-2 flex items-center gap-2 text-sm">
                        <Paperclip size={16} />
                        <span className="min-w-0 truncate">
                          {expenseDraft.attachment.name}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setExpenseDraft({
                              ...expenseDraft,
                              attachment: undefined,
                            })
                          }
                          className="shrink-0 font-semibold text-rose-600"
                        >
                          นำออก
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <div className="mt-4 rounded-xl bg-blue-50 p-3 text-sm text-blue-900 dark:bg-blue-950 dark:text-blue-200 sm:p-4">
                  <p className="text-xs">
                    ยอดก่อนรายการนี้:{" "}
                    {currentReportBalance === undefined
                      ? "ไม่มีข้อมูล"
                      : `${money(currentReportBalance)} บาท`}
                  </p>
                  <p className="mt-2 border-t border-blue-200 pt-2 dark:border-blue-800">
                    ยอดคงเหลือในรายงานหลังหัก (ประมาณการ):{" "}
                    <strong
                      className={`tabular-nums text-lg ${projectedBalance !== undefined && projectedBalance < 0 ? "text-rose-600 dark:text-rose-400" : "text-blue-700 dark:text-blue-200"}`}
                    >
                      {projectedBalance === undefined
                        ? "ไม่มีข้อมูล"
                        : `${money(projectedBalance)} บาท`}
                    </strong>
                  </p>
                </div>
              </div>
              <div
                data-expense-form-actions
                className="flex shrink-0 justify-end gap-2 border-t border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900 sm:px-6"
              >
                <button
                  type="button"
                  onClick={() => {
                    setExpenseDraft(null);
                    setEditingExpenseId(null);
                    setError("");
                  }}
                  className={`${button} border border-slate-200`}
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={() => void saveExpense()}
                  disabled={
                    saving || (tourActive && selected.id === "tour-project")
                  }
                  className={`${button} bg-blue-600 text-white disabled:opacity-40`}
                >
                  {tourActive && selected.id === "tour-project"
                    ? "ตัวอย่าง ไม่บันทึก"
                    : saving
                      ? "กำลังบันทึก..."
                      : editingExpenseId
                        ? "บันทึกการแก้ไข"
                        : demo
                          ? "เพิ่มในตัวอย่าง"
                          : "บันทึกค่าใช้จ่าย"}
                </button>
              </div>
            </section>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
