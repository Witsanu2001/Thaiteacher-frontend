import { AlignmentType, PageOrientation, Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableLayoutType, TableRow, TextRun, WidthType } from "docx";
import { validateAiDocument, type AiDocument } from "../const/aiDocument";

const textRuns = (text: string, bold = false) => text.split(/\r\n|\r|\n/).map((line, index) => new TextRun({ text: line, bold, ...(index ? { break: 1 } : {}) }));
export async function buildAiDocument(input: AiDocument): Promise<Uint8Array> {
  const draft = validateAiDocument(input);
  const pageWidth = draft.layout?.orientation === "landscape" ? 16838 : 11906;
  const margin = draft.layout ? Math.round(draft.layout.marginMm * 56.693) : 1134;
  const contentWidth = pageWidth - margin * 2;
  const align = {left:AlignmentType.LEFT,center:AlignmentType.CENTER,right:AlignmentType.RIGHT,justify:AlignmentType.JUSTIFIED};
  const children: (Paragraph | Table)[] = [new Paragraph({ heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: textRuns(draft.title, true) })];
  for (const block of draft.blocks) {
    if (block.kind === "table") {
      if (block.text.trim()) children.push(new Paragraph({ children: textRuns(block.text, true), keepNext: true, spacing: { before: 160, after: 80 } }));
      const count = block.rows[0].length;
      const widths = Array.from({ length: count }, (_, index) => Math.floor(contentWidth * (block.widths?.[index] ?? 100/count) / 100));
      widths[count-1] += contentWidth - widths.reduce((a,b)=>a+b,0);
      children.push(new Table({ layout: TableLayoutType.FIXED, columnWidths: widths, width: { size: contentWidth, type: WidthType.DXA }, rows: block.rows.map((row, index) => new TableRow({ tableHeader: index === 0, cantSplit: true, children: row.map((cell, col) => new TableCell({ width: { size: widths[col], type: WidthType.DXA }, margins: { top: 60, bottom: 60, left: 80, right: 80 }, children: [new Paragraph({ spacing: { before: 0, after: 0, line: 240 }, children: textRuns(cell, index === 0) })] })) })) }));
      children.push(new Paragraph({ spacing: { after: 80 }, text: "" }));
    } else {
      children.push(new Paragraph({
        ...(block.kind === "heading" ? { heading: HeadingLevel.HEADING_1, keepNext: true } : {}),
        alignment: block.align ? align[block.align] : block.kind === "signature" ? AlignmentType.RIGHT : AlignmentType.LEFT,
        spacing: { before: block.kind === "signature" ? 240 : 0, after: 100, line: 276 },
        children: textRuns(block.text, block.kind === "heading"),
      }));
    }
  }
  const doc = new Document({ creator: "ThaiTeacher", title: draft.title, styles: { default: { document: { run: { font: "TH Sarabun PSK", size: Math.round((draft.layout?.fontSize ?? 16) * 2), color: "000000" }, paragraph: { spacing: { line: 276, after: 100 } } } }, paragraphStyles: [{ id: "Title", name: "Title", basedOn: "Normal", run: { font: "TH Sarabun PSK", size: 36, bold: true, color: "000000" } }, { id: "Heading1", name: "Heading 1", basedOn: "Normal", run: { font: "TH Sarabun PSK", size: 32, bold: true, color: "000000" } }] }, sections: [{ properties: { page: { size: { width: 11906, height: 16838, orientation: draft.layout?.orientation === "landscape" ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT }, margin: { top: margin, bottom: margin, left: margin, right: margin } } }, children }] });
  return new Uint8Array(await (await Packer.toBlob(doc)).arrayBuffer());
}
