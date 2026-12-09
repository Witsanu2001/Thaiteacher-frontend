import { Fragment } from "react";
import {
  assessmentGroups,
  assessmentItems,
  assessmentScores,
  type AssessmentAnswer,
} from "../const/projectAssessment";
export default function ProjectAssessmentFields({
  value = {},
  disabled,
  onChange,
  title = "แบบประเมินผลโครงการ",
}: {
  value?: Record<string, AssessmentAnswer>;
  disabled: boolean;
  onChange: (value: Record<string, AssessmentAnswer>) => void;
  title?: string;
}) {
  const answered = assessmentItems.filter(
      ([id]) => value[id]?.score !== undefined,
    ),
    total = answered.reduce((sum, [id]) => sum + (value[id].score ?? 0), 0);
  const update = (id: string, next: AssessmentAnswer) =>
    onChange({ ...value, [id]: { ...value[id], ...next } });
  return (
    <fieldset
      disabled={disabled}
      className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700"
    >
      <legend className="px-1 font-semibold">{title}</legend>
      <p className="text-sm text-slate-500">
        เลือกได้หนึ่งคะแนนต่อข้อ: 4 ดีมาก · 3 ดี · 2 พอใช้ · 1 ควรปรับปรุง · 0
        ปรับปรุงใหม่ ข้อที่ยังไม่เลือกจะเว้นว่างใน Word
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800">
              <th className="border border-slate-300 p-2 text-left dark:border-slate-600">
                รายการ
              </th>
              {assessmentScores.map((score) => (
                <th
                  key={score}
                  className="w-12 border border-slate-300 p-2 dark:border-slate-600"
                >
                  {score}
                </th>
              ))}
              <th className="w-48 border border-slate-300 p-2 dark:border-slate-600">
                ข้อเสนอแนะ
              </th>
            </tr>
          </thead>
          <tbody>
            {assessmentGroups.map((group) => (
              <Fragment key={group.title}>
                <tr>
                  <th
                    colSpan={7}
                    className="border border-slate-300 bg-slate-50 p-2 text-left dark:border-slate-600 dark:bg-slate-800"
                  >
                    {group.title}
                  </th>
                </tr>
                {group.items.map(([id, label]) => (
                  <tr key={id}>
                    <td className="border border-slate-300 p-2 dark:border-slate-600">
                      {id} {label}
                    </td>
                    {assessmentScores.map((score) => (
                      <td
                        key={score}
                        className="border border-slate-300 p-2 text-center dark:border-slate-600"
                      >
                        <input
                          type="checkbox"
                          aria-label={`คะแนน ${id} ระดับ ${score}`}
                          checked={value[id]?.score === score}
                          onChange={() =>
                            update(id, {
                              score:
                                value[id]?.score === score ? undefined : score,
                            })
                          }
                          className="size-4 accent-blue-600"
                        />
                      </td>
                    ))}
                    <td className="border border-slate-300 p-2 dark:border-slate-600">
                      <input
                        aria-label={`ข้อเสนอแนะ ${id}`}
                        maxLength={1000}
                        value={value[id]?.note || ""}
                        onChange={(event) =>
                          update(id, { note: event.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-transparent p-2 dark:border-slate-600"
                      />
                    </td>
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm font-semibold" aria-live="polite">
        คะแนนรวม {total} / {assessmentItems.length * 4} · ประเมินแล้ว{" "}
        {answered.length} / {assessmentItems.length} ข้อ
      </p>
    </fieldset>
  );
}
