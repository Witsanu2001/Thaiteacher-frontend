import { useLayoutEffect, useRef, useState } from "react";
import type { ReportBlock, ReportLayout } from "../funtion/reportPageLayout";
import {
  reportTableAlign,
  reportTableAmount,
  blockDateText,
  defaultTableHeaders,
  signatureText,
} from "../funtion/reportPageLayout";

import type { BalanceRow as DataRow } from "../funtion/types";
export function ReportBlockView({
  block,
  date,
  rows,
}: {
  block: ReportBlock;
  date: string;
  rows?: DataRow[];
}) {
  const align = block.align || "left";
  const textStyle = {
    textAlign: align,
    fontSize: `${block.fontSize || 12}pt`,
    fontWeight: block.bold === false ? 400 : 600,
    fontStyle: block.italic ? "italic" : "normal",
    textDecoration: block.underline ? "underline" : "none",
  } as const;
  if (block.type === "divider")
    return <div className="my-1 border-t border-black" />;
  if (block.type === "text")
    return (
      <p className="whitespace-pre-wrap" style={textStyle}>
        {block.text || "ข้อความ"}
      </p>
    );
  if (block.type === "date")
    return <p style={textStyle}>{blockDateText(block, date)}</p>;
  if (block.type === "signature")
    return (
      <div className="pt-2 leading-tight" style={textStyle}>
        <p className="whitespace-pre-wrap">{signatureText(block)}</p>
      </div>
    );
  const totals = (rows || []).reduce(
    (a, r) => ({
      cash: a.cash + (r.group ? 0 : r.cash),
      bank: a.bank + (r.group ? 0 : r.bank),
      government: a.government + (r.group ? 0 : r.government),
    }),
    { cash: 0, bank: 0, government: 0 },
  );
  return (
    <div className="w-full min-w-0 overflow-hidden">
      <table
        className="w-full table-fixed border-collapse border border-black leading-[1.2]"
        style={{ fontSize: `${block.tableFontSize || 10}pt` }}
      >
        <colgroup>
          <col className="w-[32%]" />
          <col className="w-[12%]" />
          <col className="w-[15%]" />
          <col className="w-[16%]" />
          <col className="w-[13%]" />
          <col className="w-[12%]" />
        </colgroup>
        <thead>
          <tr>
            {defaultTableHeaders.map((h, i) => (
              <th
                key={i}
                className="whitespace-pre-wrap border border-black px-0.5 py-[3px] break-words"
                style={{
                  textAlign: reportTableAlign(block, i, "header"),
                  backgroundColor:
                    block.tableHeaderColor === "blue"
                      ? "#dbeafe"
                      : block.tableHeaderColor === "gray"
                        ? "#e5e7eb"
                        : "#fff",
                  fontWeight:
                    block.tableHeaderBold === false ? "normal" : "bold",
                  fontSize: `${block.tableHeaderFontSize || 10}pt`,
                  printColorAdjust: "exact",
                }}
              >
                {block.tableHeaders?.[i] ?? h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {(rows || []).map((r, i) => (
            <tr key={i}>
              <td
                className="break-words border border-black px-1 py-[3px]"
                style={{ paddingLeft: 4 + (r.level || 0) * 10, textAlign: reportTableAlign(block,0,"body") }}
              >
                {r.level ? "- " : ""}
                {r.name}
              </td>
              {[
                r.cash,
                r.bank,
                r.government,
                r.cash + r.bank + r.government,
              ].map((v, j) => (
                <td
                  key={j}
                  style={{textAlign:reportTableAlign(block,j+1,"body")}}
                  className="border border-black px-0.5 py-[3px] text-right text-[9pt] tabular-nums whitespace-nowrap"
                >
                  {r.group ? "" : reportTableAmount(v, block)}
                </td>
              ))}
              <td style={{textAlign:reportTableAlign(block,5,"body")}} className="whitespace-pre-wrap break-words border border-black px-1 py-[3px] align-top">
                {r.note || ""}
              </td>
            </tr>
          ))}
          <tr className="font-bold">
            <td style={{textAlign:reportTableAlign(block,0,"total")}} className="border border-black px-1 py-[3px]">{block.tableTotalLabel ?? "รวมทั้งสิ้น"}</td>
            {[
              totals.cash,
              totals.bank,
              totals.government,
              totals.cash + totals.bank + totals.government,
            ].map((v, i) => (
              <td
                key={i}
                style={{textAlign:reportTableAlign(block,i+1,"total")}}
                className="border border-black px-0.5 py-[3px] text-right text-[9pt] tabular-nums whitespace-nowrap"
              >
                {reportTableAmount(v, block)}
              </td>
            ))}
            <td style={{textAlign:reportTableAlign(block,5,"total")}} className="whitespace-pre-wrap border border-black px-1 py-[3px]">{block.tableTotalNote || ""}</td>
          </tr>
        </tbody>
      </table>
      {!rows && (
        <p className="py-2 text-center text-xs text-slate-400 print:hidden">
          ตารางรายงานจะแสดงข้อมูลเมื่อเปิดตัวอย่างส่งออก
        </p>
      )}
    </div>
  );
}
export default function ReportPageCanvas({
  layout,
  date,
  rows,
  onSlot,
  onRowMenu,
}: {
  layout: ReportLayout;
  date: string;
  rows?: DataRow[];
  onSlot?: (page: number, row: number, slot: number) => void;
  onRowMenu?: (page: number, row: number) => void;
}) {
  const edit = !!onSlot;
  const canvasRef = useRef<HTMLDivElement>(null);
  const [overflowPages, setOverflowPages] = useState<number[]>([]);
  useLayoutEffect(() => {
    const check = () => {
      const sections =
        canvasRef.current?.querySelectorAll<HTMLElement>("[data-report-page]");
      const next = Array.from(sections || []).flatMap((section, i) => {
        const content = section.querySelector<HTMLElement>(
          "[data-report-content]",
        );
        if (!content) return [];
        const style = getComputedStyle(section);
        const availableHeight =
          section.clientHeight -
          parseFloat(style.paddingTop) -
          parseFloat(style.paddingBottom);
        const availableWidth =
          section.clientWidth -
          parseFloat(style.paddingLeft) -
          parseFloat(style.paddingRight);
        const scale = Math.min(
          1,
          availableHeight / content.scrollHeight,
          availableWidth / content.scrollWidth,
        );
        content.style.transform = `scale(${scale})`;
        content.style.transformOrigin = "top left";
        return scale < 0.82 ? [i + 1] : [];
      });
      setOverflowPages((old) =>
        old.join(",") === next.join(",") ? old : next,
      );
    };
    check();
    const observer = new ResizeObserver(check);
    canvasRef.current
      ?.querySelectorAll("[data-report-content]")
      .forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [edit, layout, rows]);
  return (
    <div
      ref={canvasRef}
      className="space-y-5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden print:space-y-0 print:overflow-visible"
    >
      {layout.pages.map((page, pi) => (
        <section
          key={page.id}
          data-report-page
          data-tour={edit && pi === 0 ? "report-paper" : undefined}
          className="relative mx-auto box-border h-[297mm] w-[210mm] bg-white px-[15mm] pb-[10mm] pt-[18mm] font-sarabun text-[12pt] font-semibold leading-[1.15] text-black shadow-lg print:break-after-page print:shadow-none last:print:break-after-auto"
        >
          {!edit && overflowPages.includes(pi + 1) && (
            <p className="absolute right-[15mm] top-1 z-10 rounded bg-red-50 px-2 text-xs text-red-700 print:hidden">
              เนื้อหาเกิน 1 หน้า · เพิ่มหน้ากระดาษหรือย่อข้อความ
            </p>
          )}
          {edit && (
            <span className="absolute right-5 top-3 text-xs text-slate-400 print:hidden">
              หน้า {pi + 1}
            </span>
          )}
          <div data-report-content className="space-y-0">
            {page.rows.map((row, ri) => (
              <div
                key={row.id}
                className="relative"
                style={{
                  minHeight:
                    !edit && row.blocks.every((block) => !block)
                      ? "1.2em"
                      : undefined,
                }}
              >
                <div
                  className="grid gap-1"
                  style={{
                    gridTemplateColumns: `repeat(${row.columns},minmax(0,1fr))`,
                  }}
                >
                  {row.blocks.map((block, si) => (
                    <div
                      key={si}
                      data-tour={
                        edit && pi === 0 && ri === 0 && si === 0
                          ? "report-slot"
                          : undefined
                      }
                      className={`min-w-0 ${edit ? "group relative rounded border border-dashed border-blue-200 hover:border-blue-500" : ""} ${block?.type === "table" ? "col-span-full" : ""}`}
                      onClick={edit ? () => onSlot(pi, ri, si) : undefined}
                    >
                      {block ? (
                        <div className={edit ? "pointer-events-none p-1" : ""}>
                          <ReportBlockView
                            block={block}
                            date={date}
                            rows={rows}
                          />
                        </div>
                      ) : edit ? (
                        <button
                          type="button"
                          className="w-full min-h-12 text-sm text-blue-500"
                        >
                          + เพิ่มเนื้อหา
                        </button>
                      ) : null}
                      {edit && block && (
                        <span className="absolute right-1 top-0 hidden rounded bg-blue-600 px-1 text-xs text-white group-hover:block">
                          แก้ไข
                        </span>
                      )}
                    </div>
                  ))}
                </div>
                {edit && (
                  <button
                    type="button"
                    data-tour={
                      pi === 0 && ri === 0 ? "report-row-menu" : undefined
                    }
                    onClick={() => onRowMenu?.(pi, ri)}
                    aria-label="จัดแถว"
                    className="absolute -left-7 top-1 rounded px-1 text-xl leading-none text-slate-500 hover:bg-blue-100"
                  >
                    ⋮
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
