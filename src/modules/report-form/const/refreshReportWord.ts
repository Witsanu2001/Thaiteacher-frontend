import JSZip from "jszip";
import type { BalanceRow } from "../../../shared/funtion/types";
import { money } from "../../../shared/funtion/money";

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const children = (node: Element, name: string) => Array.from(node.children).filter(c => c.namespaceURI === W && c.localName === name);
const texts = (node: Element) => Array.from(node.getElementsByTagNameNS(W, "t"));
const text = (node: Element) => texts(node).map(t => t.textContent || "").join("");
const key = (value: string) => value.replace(/^[\s　-]+/, "").replace(/\s/g, "");

/** Derive a dated preview; never mutate or persist the saved Word layout. */
export async function refreshReportWord(bytes: ArrayBuffer, date: string, rows: BalanceRow[]): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(bytes);
  const entry = zip.file("word/document.xml");
  if (!entry) throw new Error("report_template_missing");
  const xml = new DOMParser().parseFromString(await entry.async("string"), "application/xml");
  if (xml.getElementsByTagName("parsererror").length) throw new Error("report_template_invalid");
  const replaceCell = (cell: Element, value: string) => {
    const p = children(cell, "p")[0];
    if (!p) throw new Error("report_cell_invalid");
    const properties = p.getElementsByTagNameNS(W, "rPr")[0]?.cloneNode(true);
    for (const child of Array.from(cell.children)) if (child !== p && child.localName !== "tcPr") child.remove();
    for (const child of Array.from(p.children)) if (child.localName !== "pPr") child.remove();
    const run = xml.createElementNS(W, "w:r");
    if (properties) run.append(properties);
    value.replace(/\r\n?/g, "\n").split("\n").forEach((line, i) => {
      if (i) run.append(xml.createElementNS(W, "w:br"));
      const t = xml.createElementNS(W, "w:t"); t.setAttribute("xml:space", "preserve"); t.textContent = line; run.append(t);
    });
    p.append(run);
  };
  let found = false;
  for (const table of Array.from(xml.getElementsByTagNameNS(W, "tbl"))) {
    const existing = children(table, "tr");
    const header = existing[0] && children(existing[0], "tc");
    if (!header || header.length !== 6 || key(text(header[0])) !== "ประเภท" || key(text(header[1])) !== "เงินสด" || key(text(header[4])) !== "รวม") continue;
    const samples = existing.slice(1);
    if (!samples.length) throw new Error("report_table_empty");
    const totals = rows.reduce((s, r) => r.group ? s : [s[0]+r.cash,s[1]+r.bank,s[2]+r.government], [0,0,0]);
    const values = rows.map(r => [`${"　".repeat(r.level || 0)}${r.level ? "- " : ""}${r.name}`, ...[r.cash,r.bank,r.government,r.cash+r.bank+r.government].map(n => r.group ? "" : money(n)), r.note || ""]);
    values.push(["รวมทั้งสิ้น", ...[...totals, totals.reduce((a,b)=>a+b,0)].map(money), ""]);
    values.forEach(value => {
      const sample = samples.find(r => key(text(children(r,"tc")[0])) === key(value[0])) || samples[0];
      const row = sample.cloneNode(true) as Element;
      const cells = children(row,"tc");
      if (cells.length !== 6) throw new Error("report_table_invalid");
      cells.forEach((cell,i)=>replaceCell(cell,value[i]));
      table.insertBefore(row,samples[0]);
    });
    samples.forEach(r=>r.remove()); found = true;
  }
  if (!found) throw new Error("report_table_missing");
  const [year, month, day] = date.split("-").map(Number);
  const monthName = new Intl.DateTimeFormat("th-TH",{month:"long"}).format(new Date(year,month-1,1));
  const datePattern = /[0-9๐-๙]{1,2}\s*เดือน\s*[^\s]+\s*พ\.?ศ\.?\s*[0-9๐-๙]{4}/g;
  let dates = 0;
  for (const p of Array.from(xml.getElementsByTagNameNS(W,"p"))) {
    const nodes = texts(p), original = text(p);
    const matches = Array.from(original.matchAll(datePattern)).reverse();
    for (const match of matches) {
      const start = match.index!, end = start + match[0].length;
      let offset = 0;
      nodes.forEach(node=>{
        const value = node.textContent || "", next = offset + value.length;
        if (next > start && offset < end) node.textContent = value.slice(0,Math.max(0,start-offset)) + (offset <= start ? `${day} เดือน ${monthName} พ.ศ. ${year+543}` : "") + value.slice(Math.max(0,end-offset));
        offset = next;
      }); dates++;
    }
  }
  if (!dates) throw new Error("report_date_missing");
  zip.file("word/document.xml",new XMLSerializer().serializeToString(xml));
  return zip.generateAsync({type:"uint8array",compression:"DEFLATE"});
}
