import JSZip from "jszip";
import type { BalanceRow } from "../../../shared/funtion/types";
import { money } from "../../../shared/funtion/money";

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const children = (node: Element, name: string) => Array.from(node.children).filter(child => child.namespaceURI === W && child.localName === name);
const text = (node: Element) => Array.from(node.getElementsByTagNameNS(W, "t")).map(item => item.textContent || "").join("").trim();

/** Upgrade the old empty report placeholder without replacing the rest of the user's document. */
export async function fillEmptyReportTable(bytes: ArrayBuffer, rows: BalanceRow[]): Promise<Uint8Array | null> {
  if (!rows.length) return null;
  const zip = await JSZip.loadAsync(bytes);
  const entry = zip.file("word/document.xml");
  if (!entry) return null;
  const xml = new DOMParser().parseFromString(await entry.async("string"), "application/xml");
  if (xml.getElementsByTagName("parsererror").length) return null;
  let changed = false;
  for (const table of Array.from(xml.getElementsByTagNameNS(W, "tbl"))) {
    const tableRows = children(table, "tr");
    if (tableRows.length !== 2) continue;
    const headers = children(tableRows[0], "tc").map(text);
    const templateCells = children(tableRows[1], "tc");
    if (headers.length !== 6 || headers[0] !== "ประเภท" || headers[1] !== "เงินสด" || headers[4] !== "รวม") continue;
    if (templateCells.length !== 6 || text(templateCells[0]) !== "รวมทั้งสิ้น") continue;
    if (templateCells.slice(1, 5).some(cell => !/^0(?:\.00)?$/.test(text(cell).replaceAll(",", "")))) continue;
    const totals = rows.reduce((sum, row) => row.group ? sum : ({cash: sum.cash + row.cash, bank: sum.bank + row.bank, government: sum.government + row.government}), {cash: 0, bank: 0, government: 0});
    const values = rows.map(row => [ `${"　".repeat(row.level || 0)}${row.name}`, ...[row.cash, row.bank, row.government, row.cash + row.bank + row.government].map(value => row.group ? "" : money(value)), row.note || "" ]);
    values.push(["รวมทั้งสิ้น", money(totals.cash), money(totals.bank), money(totals.government), money(totals.cash + totals.bank + totals.government), ""]);
    for (const [index, value] of values.entries()) {
      const row = tableRows[1].cloneNode(true) as Element;
      for (const [column, cell] of children(row, "tc").entries()) {
        const paragraph = cell.getElementsByTagNameNS(W, "p")[0];
        if (!paragraph) continue;
        let properties = children(paragraph, "pPr")[0];
        if (!properties) { properties = xml.createElementNS(W, "w:pPr"); paragraph.prepend(properties); }
        let justification = children(properties, "jc")[0];
        if (!justification) { justification = xml.createElementNS(W, "w:jc"); properties.append(justification); }
        justification.setAttributeNS(W, "w:val", column > 0 && column < 5 ? "right" : "left");
        const sampleRun = paragraph.getElementsByTagNameNS(W, "r")[0];
        const runProperties = sampleRun?.getElementsByTagNameNS(W, "rPr")[0]?.cloneNode(true) as Element | undefined;
        for (const child of Array.from(paragraph.children)) if (child.localName !== "pPr") child.remove();
        const run = xml.createElementNS(W, "w:r");
        if (runProperties) {
          if (index !== values.length - 1 && !rows[index]?.group) {
            for (const bold of Array.from(runProperties.getElementsByTagNameNS(W, "b"))) bold.remove();
          }
          run.append(runProperties);
        }
        value[column].replace(/\r\n?/g, "\n").split("\n").forEach((line, index) => {
          if (index) run.append(xml.createElementNS(W, "w:br"));
          const content = xml.createElementNS(W, "w:t");
          content.setAttribute("xml:space", "preserve");
          content.textContent = line;
          run.append(content);
        });
        paragraph.append(run);
      }
      table.insertBefore(row, tableRows[1]);
    }
    tableRows[1].remove();
    changed = true;
  }
  if (!changed) return null;
  zip.file("word/document.xml", new XMLSerializer().serializeToString(xml));
  return zip.generateAsync({type: "uint8array", compression: "DEFLATE"});
}

/** Repair the report grid only; preserve all authored text, paragraphs and soft line breaks. */
export async function repairReportTableLayout(bytes: ArrayBuffer): Promise<Uint8Array | null> {
  const zip = await JSZip.loadAsync(bytes);
  const entry = zip.file("word/document.xml");
  if (!entry) return null;
  const original = await entry.async("string");
  const xml = new DOMParser().parseFromString(original, "application/xml");
  if (xml.getElementsByTagName("parsererror").length) return null;
  const ensure = (parent: Element, name: string) => {
    let child = children(parent, name)[0];
    if (!child) {
      child = xml.createElementNS(W, `w:${name}`);
      if (["tblPr", "tcPr", "pPr"].includes(name)) parent.prepend(child);
      else if (name === "tblGrid") parent.insertBefore(child, children(parent, "tr")[0] || null);
      else parent.append(child);
    }
    return child;
  };
  const section = xml.getElementsByTagNameNS(W, "sectPr")[0];
  const size = section && children(section, "pgSz")[0];
  const margins = section && children(section, "pgMar")[0];
  const width = Math.max(4000, Number(size?.getAttributeNS(W, "w") || 11906) - Number(margins?.getAttributeNS(W, "left") || 850) - Number(margins?.getAttributeNS(W, "right") || 850));
  const widths = [0.29, 0.11, 0.13, 0.14, 0.13].map(ratio => Math.round(width * ratio));
  widths.push(width - widths.reduce((sum, value) => sum + value, 0));
  let changed = false;
  for (const table of Array.from(xml.getElementsByTagNameNS(W, "tbl"))) {
    const tableRows = children(table, "tr");
    const headers = tableRows[0] && children(tableRows[0], "tc").map(text);
    if (!headers || headers.length !== 6 || headers[0] !== "ประเภท" || headers[1] !== "เงินสด" || headers[4] !== "รวม") continue;
    const properties = ensure(table, "tblPr");
    ensure(properties, "tblLayout").setAttributeNS(W, "w:type", "fixed");
    const tableWidth = ensure(properties, "tblW");
    tableWidth.setAttributeNS(W, "w:type", "dxa"); tableWidth.setAttributeNS(W, "w:w", String(width));
    const grid = ensure(table, "tblGrid");
    grid.replaceChildren(...widths.map(value => { const column = xml.createElementNS(W, "w:gridCol"); column.setAttributeNS(W, "w:w", String(value)); return column; }));
    for (const [rowIndex, row] of tableRows.entries()) {
      const height = children(row, "trPr")[0]?.getElementsByTagNameNS(W, "trHeight")[0];
      if (height) height.setAttributeNS(W, "w:hRule", "atLeast");
      const cells = children(row, "tc");
      if (cells.length !== 6) continue;
      cells.forEach((cell, column) => {
        const cellProperties = ensure(cell, "tcPr");
        const cellWidth = ensure(cellProperties, "tcW");
        cellWidth.setAttributeNS(W, "w:type", "dxa"); cellWidth.setAttributeNS(W, "w:w", String(widths[column]));
        ensure(cellProperties, "vAlign").setAttributeNS(W, "w:val", "top");
        if (rowIndex && column === 5) {
          for (const paragraph of children(cell, "p")) {
            const spacing = ensure(ensure(paragraph, "pPr"), "spacing");
            spacing.setAttributeNS(W, "w:before", "0");
            spacing.setAttributeNS(W, "w:after", "0");
            spacing.setAttributeNS(W, "w:line", "240");
            spacing.setAttributeNS(W, "w:lineRule", "auto");
          }
        }
        if (rowIndex && column > 0 && column < 5) {
          ensure(cellProperties, "noWrap");
          for (const paragraph of children(cell, "p")) ensure(ensure(paragraph, "pPr"), "jc").setAttributeNS(W, "w:val", "right");
        }
      });
    }
    changed = true;
  }
  if (!changed) return null;
  const serialized = new XMLSerializer().serializeToString(xml);
  if (serialized === original) return null;
  zip.file("word/document.xml", serialized);
  return zip.generateAsync({type: "uint8array", compression: "DEFLATE"});
}
