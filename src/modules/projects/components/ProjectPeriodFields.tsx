import { useState } from "react";
import {
  scheduleStatusFor,
  type ProjectReportDetails,
} from "../const/projectReport";
const months = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];
const input =
  "mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white";
function MonthRange({
  title,
  start = "",
  end = "",
  fiscalYear,
  onChange,
}: {
  title: string;
  start?: string;
  end?: string;
  fiscalYear: number;
  onChange: (start?: string, end?: string) => void;
}) {
  const [parts, setParts] = useState({
    startMonth: start.slice(5),
    startYear: start ? String(Number(start.slice(0, 4)) + 543) : "",
    endMonth: end.slice(5),
    endYear: end ? String(Number(end.slice(0, 4)) + 543) : "",
  });
  const years = Array.from(
    new Set(
      [
        ...Array.from({ length: 21 }, (_, index) =>
          String(fiscalYear - 10 + index),
        ),
        parts.startYear,
        parts.endYear,
      ].filter(Boolean),
    ),
  ).sort();
  function update(next: Partial<typeof parts>) {
    const value = { ...parts, ...next };
    setParts(value);
    onChange(
      value.startMonth && value.startYear
        ? `${Number(value.startYear) - 543}-${value.startMonth}`
        : undefined,
      value.endMonth && value.endYear
        ? `${Number(value.endYear) - 543}-${value.endMonth}`
        : undefined,
    );
  }
  return (
    <div role="group" aria-label={title} className="space-y-2">
      <h4 className="text-sm font-semibold">{title}</h4>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(
          [
            ["startMonth", "เดือนเริ่มต้น"],
            ["startYear", "ปีเริ่มต้น (พ.ศ.)"],
            ["endMonth", "เดือนสิ้นสุด"],
            ["endYear", "ปีสิ้นสุด (พ.ศ.)"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="text-sm">
            {label}
            <select
              aria-label={label}
              value={parts[key]}
              onChange={(event) => update({ [key]: event.target.value })}
              className={input}
            >
              <option value="">
                {key.endsWith("Month") ? "เลือกเดือน" : "เลือกปี"}
              </option>
              {key.endsWith("Month")
                ? months.map((month, index) => (
                    <option
                      key={month}
                      value={String(index + 1).padStart(2, "0")}
                    >
                      {month}
                    </option>
                  ))
                : years.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
            </select>
          </label>
        ))}
      </div>
    </div>
  );
}
export default function ProjectPeriodFields({
  value,
  fiscalYear,
  onChange,
}: {
  value: ProjectReportDetails;
  fiscalYear: number;
  onChange: (value: Partial<ProjectReportDetails>) => void;
}) {
  const start = value.actualStartMonth || value.actualStartDate?.slice(0, 7);
  const selected = scheduleStatusFor(
    value.plannedStartMonth,
    value.plannedEndMonth,
    start,
    value.actualEndMonth,
  );
  const change = (next: Partial<ProjectReportDetails>) =>
    onChange({
      actualStartMonth: start,
      ...next,
      actualStartDate: undefined,
      actualPeriod: undefined,
      scheduleStatus: undefined,
    });
  return (
    <div className="space-y-5">
      <MonthRange
        title="1. เวลาดำเนินการตามแผน"
        start={value.plannedStartMonth}
        end={value.plannedEndMonth}
        fiscalYear={fiscalYear}
        onChange={(plannedStartMonth, plannedEndMonth) =>
          change({ plannedStartMonth, plannedEndMonth })
        }
      />
      <MonthRange
        title="2. เวลาดำเนินการจริง"
        start={start}
        end={value.actualEndMonth}
        fiscalYear={fiscalYear}
        onChange={(actualStartMonth, actualEndMonth) =>
          change({ actualStartMonth, actualEndMonth })
        }
      />
      {value.actualPeriod && !start && !value.actualEndMonth && (
        <p className="text-xs text-slate-500">
          ข้อมูลเดิม: {value.actualPeriod}
        </p>
      )}
      <p className="text-sm font-semibold">ผลเทียบระยะเวลาตามแผน (อัตโนมัติ)</p>
      <div className="flex flex-wrap gap-4">
        {(
          [
            ["on_plan", "ตามแผน"],
            ["early", "เร็วกว่าแผน"],
            ["late", "ช้ากว่าแผน"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={selected === key}
              disabled
              className="size-4 accent-blue-600"
            />
            {label}
          </label>
        ))}
      </div>
      <p className="text-xs text-slate-500">
        เมื่อเลือกครบทั้งสองช่วง
        ระบบจะเทียบเดือนสิ้นสุดจริงกับเดือนสิ้นสุดตามแผนให้อัตโนมัติ
      </p>
    </div>
  );
}
