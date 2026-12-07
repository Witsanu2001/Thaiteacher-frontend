import type { SchoolProject } from "../const/projectModel";
import { projectBudget } from "../const/projectModel";
import type { ProjectExpense } from "../../../config/services/projects.service";

const money = (value: number) =>
  new Intl.NumberFormat("th-TH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
export default function DepartmentSpendingDashboard({
  projects,
  expenses,
}: {
  projects: SchoolProject[];
  expenses: ProjectExpense[];
}) {
  const departments = new Map<
    string,
    { budget: number; spent: number; count: number }
  >();
  for (const project of projects) {
    const name = project.department.trim() || "ยังไม่ระบุฝ่าย";
    const current = departments.get(name) || { budget: 0, spent: 0, count: 0 };
    current.budget += projectBudget(project);
    current.spent += expenses
      .filter((entry) => entry.id.startsWith(`pexp_${project.id}_`))
      .reduce((sum, entry) => sum + entry.amount, 0);
    current.count++;
    departments.set(name, current);
  }
  return (
    <div>
      {departments.size ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
          {[...departments]
            .sort(([a], [b]) => a.localeCompare(b, "th"))
            .map(([name, { budget, spent, count }]) => {
              const percent = budget > 0 ? (spent / budget) * 100 : 0;
              const color = spent > budget ? "#f43f5e" : "#3b82f6";
              return (
                <article
                  key={name}
                  aria-label={`การใช้จ่าย ${name}`}
                  className="min-w-0 rounded-xl bg-slate-50 p-4 dark:bg-slate-800"
                >
                  <h4 className="break-words font-semibold">{name}</h4>
                  <p className="mt-1 text-xs text-slate-500">{count} โครงการ</p>
                  <div
                    role="img"
                    aria-label={
                      budget > 0
                        ? `${name} ใช้จ่าย ${percent.toFixed(1)}% ของวงเงินตามแผน`
                        : `${name} ยังไม่มีวงเงินตามแผน`
                    }
                    className="mx-auto my-4 grid size-32 place-items-center rounded-full p-3"
                    style={{
                      background: `conic-gradient(${color} ${Math.min(100, percent)}%, var(--ring-track, #dbeafe) 0)`,
                    }}
                  >
                    <div className="flex size-full flex-col items-center justify-center rounded-full bg-slate-50 dark:bg-slate-800">
                      <strong className="text-2xl tabular-nums">
                        {budget > 0 ? `${percent.toFixed(1)}%` : "—"}
                      </strong>
                      <span className="text-xs text-slate-500">
                        ใช้จ่ายแล้ว
                      </span>
                    </div>
                  </div>
                  <dl className="space-y-2 text-sm">
                    <div className="flex flex-wrap justify-between gap-1">
                      <dt className="text-slate-500">ใช้จ่ายแล้ว</dt>
                      <dd className="font-semibold tabular-nums text-blue-600 dark:text-blue-300">
                        {money(spent)} บาท
                      </dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-1">
                      <dt className="text-slate-500">วงเงินตามแผน</dt>
                      <dd className="tabular-nums">{money(budget)} บาท</dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-1">
                      <dt className="text-slate-500">
                        {spent > budget ? "เกินแผน" : "คงเหลือตามแผน"}
                      </dt>
                      <dd
                        className={`font-semibold tabular-nums ${spent > budget ? "text-rose-600 dark:text-rose-300" : "text-emerald-700 dark:text-emerald-300"}`}
                      >
                        {money(Math.abs(budget - spent))} บาท
                      </dd>
                    </div>
                  </dl>
                  {budget === 0 && (
                    <p className="mt-2 text-xs text-slate-500">
                      ยังไม่มีวงเงินตามแผน จึงไม่คำนวณเปอร์เซ็นต์
                    </p>
                  )}
                </article>
              );
            })}
        </div>
      ) : (
        <p className="py-6 text-center text-sm text-slate-500">
          ยังไม่มีโครงการในปีงบประมาณนี้
        </p>
      )}
    </div>
  );
}
