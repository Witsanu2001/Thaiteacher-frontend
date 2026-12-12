import { AlignmentType, BorderStyle, Document, Packer, PageBreak, Paragraph, Table, TableCell, TableRow, TextRun, WidthType, TableLayoutType, VerticalAlign } from "docx";
import type { BalanceRow } from "../../../shared/funtion/types";
import type { ExportFormConfig } from "../../../shared/funtion/exportFormConfig";
import { receiptDateText } from "../../../shared/funtion/exportFormConfig";
import { reportTableAlign, reportTableAmount, blockDateText, defaultTableHeaders, signatureText, type ReportBlock, type ReportLayout } from "../../../shared/funtion/reportPageLayout";

type Input = { school: string; date: string; rows: BalanceRow[]; layout: ReportLayout | null; config: ExportFormConfig };
const font = "TH Sarabun PSK";
const alignment = (value?: ReportBlock["align"]) => value === "center" ? AlignmentType.CENTER : value === "right" ? AlignmentType.RIGHT : AlignmentType.LEFT;
const paragraph = (value: string, block?: ReportBlock) => new Paragraph({
  alignment: alignment(block?.align),
  spacing: { after: 0, line: 240 },
  children: value.split("\n").flatMap((line, index) => [new TextRun({ text: line || " ", break: index ? 1 : 0, font, size: (block?.fontSize || 12) * 2, bold: block?.bold !== false, italics: block?.italic || false, underline: block?.underline ? {} : undefined })]),
});
const columnWidths = [3260, 1220, 1530, 1630, 1320, 1246];
const cell = (value: string, column: number, bold = false, header = false, block?: ReportBlock, total = false) => new TableCell({
  width: { size: columnWidths[column], type: WidthType.DXA }, verticalAlign: VerticalAlign.CENTER,
  margins: { top: 45, bottom: 45, left: 65, right: 65 },
  shading: header && block?.tableHeaderColor === "blue" ? {fill: "DBEAFE"} : header && block?.tableHeaderColor === "gray" ? {fill: "E5E7EB"} : undefined,
  children: [new Paragraph({ alignment: alignment(reportTableAlign(block,column,header ? "header" : total ? "total" : "body")),
    children: value.replace(/\r\n?/g, "\n").split("\n").map((line, index) => new TextRun({ text: line, break: index ? 1 : 0, font, size: (header ? block?.tableHeaderFontSize || 10 : block?.tableFontSize || 10) * 2, bold })), spacing: { before: 0, after: 0, line: 240 } })]
});
const table = (headers: string[], rows: BalanceRow[], block?: ReportBlock) => {
  const totals = rows.reduce((sum, row) => ({ cash: sum.cash + (row.group ? 0 : row.cash), bank: sum.bank + (row.group ? 0 : row.bank), government: sum.government + (row.group ? 0 : row.government) }), { cash: 0, bank: 0, government: 0 });
  const values = rows.map((row) => [`${"　".repeat(row.level || 0)}${row.level ? "- " : ""}${row.name}`, row.group ? "" : reportTableAmount(row.cash, block), row.group ? "" : reportTableAmount(row.bank, block), row.group ? "" : reportTableAmount(row.government, block), row.group ? "" : reportTableAmount(row.cash + row.bank + row.government, block), row.note || ""]);
  values.push([block?.tableTotalLabel ?? "รวมทั้งสิ้น", reportTableAmount(totals.cash, block), reportTableAmount(totals.bank, block), reportTableAmount(totals.government, block), reportTableAmount(totals.cash + totals.bank + totals.government, block), block?.tableTotalNote || ""]);
  return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, layout: TableLayoutType.FIXED, columnWidths,
    rows: [new TableRow({ tableHeader: true, cantSplit: true, children: headers.map((heading, column) => cell(heading, column, block?.tableHeaderBold !== false, true, block)) }),
      ...values.map((value, index) => new TableRow({ cantSplit: true, children: value.map((text, column) => cell(text, column, index === values.length - 1 || !!rows[index]?.group, false, block, index === values.length - 1)) }))] });
};
const blockElements = (block: ReportBlock, date: string, rows: BalanceRow[]): (Paragraph | Table)[] => {
  if (block.type === "table") return [table(defaultTableHeaders.map((heading, index) => block.tableHeaders?.[index] ?? heading), rows, block)];
  if (block.type === "divider") return [new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "000000" } }, spacing: { after: 0 } })];
  const value = block.type === "date" ? blockDateText(block, date) : block.type === "signature" ? signatureText(block) : block.text || "";
  return [paragraph(value, block)];
};

export async function buildReportWord({ school, date, rows, layout, config }: Input): Promise<Blob> {
  const children: (Paragraph | Table)[] = [];
  if (layout) {
    layout.pages.forEach((page, pageIndex) => {
      if (pageIndex) children.push(new Paragraph({ children: [new PageBreak()] }));
      page.rows.forEach((row) => {
        if (row.blocks.every((block) => !block)) { children.push(paragraph(" ")); return; }
        if (row.columns === 1 || row.blocks.some((block) => block?.type === "table")) {
          row.blocks.forEach((block) => { if (block) children.push(...blockElements(block, date, rows)); });
          return;
        }
        children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE }, insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE } }, rows: [new TableRow({ children: row.blocks.map((block) => new TableCell({ children: block ? blockElements(block, date, rows) : [paragraph(" ")] })) })] }));
      });
    });
  } else {
    const [year, month, day] = date.split("-").map(Number);
    const thaiMonth = new Intl.DateTimeFormat("th-TH", { month: "long" }).format(new Date(year, month - 1, 1));
    const centered: ReportBlock = { id: "", type: "text", align: "center", fontSize: 12 };
    const left: ReportBlock = { ...centered, align: "left" };
    children.push(paragraph(school, left), paragraph(config.reportTitle, centered), paragraph(`ประจำวันที่ ${day} เดือน ${thaiMonth} พ.ศ. ${year + 543}`, left));
    children.push(table(defaultTableHeaders, rows));
    children.push(paragraph(`ลงชื่อ............................................. ผู้จัดทำรายงาน\n(${config.makerName || "............................................."})\nตำแหน่ง ${config.makerPosition || "............................................."}`, { id: "", type: "signature", align: "right" }));
    children.push(paragraph(config.committeeStatement));
    config.committeeNames.forEach((name, index) => children.push(paragraph(`ลงชื่อ............................................. ${config.committeePositions[index]}\n(${name || "............................................."})`)));
    children.push(paragraph(`ลงชื่อ............................................. หัวหน้าหน่วยงาน\n(${config.headName || "............................................."})\nตำแหน่ง ${config.headPosition || "............................................."}`, { id: "", type: "signature", align: "right" }));
    if (config.showDivider) children.push(new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "000000" } } }));
    children.push(paragraph(`${config.receiptStatement}     ${receiptDateText(config, date)}`));
    children.push(paragraph(`ลงชื่อ ${config.receiptName || "............................................."} ${config.receiptPosition}\nลงชื่อ ${config.subheadName || "............................................."} ${config.subheadPosition}`, { id: "", type: "signature", align: "right" }));
  }
  const document = new Document({ styles: { default: { document: { run: {font, size: 24}, paragraph: {spacing: {before: 0, after: 0, line: 240}} } } }, sections: [{ properties: { page: { size: {width: 11906, height: 16838}, margin: { top: 850, bottom: 600, left: 850, right: 850 } } }, children }] });
  return Packer.toBlob(document);
}
