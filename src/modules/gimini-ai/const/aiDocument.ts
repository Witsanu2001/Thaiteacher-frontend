export type AiDocumentBlock = {kind:"heading" | "paragraph" | "table" | "signature";text:string;rows:string[][];align?:"left"|"center"|"right"|"justify";widths?:number[]};
export type AiDocument = {title:string;blocks:AiDocumentBlock[];layout?:{orientation:"portrait"|"landscape";fontSize:number;marginMm:number}};

export function validateAiDocument(value:unknown): AiDocument {
  if (!value || typeof value !== "object") throw new Error("รูปแบบเอกสารจาก AI ไม่ถูกต้อง กรุณาลองใหม่");
  const doc = value as AiDocument;
  if (typeof doc.title !== "string" || !doc.title.trim() || doc.title.length > 200 || !Array.isArray(doc.blocks) || !doc.blocks.length || doc.blocks.length > 80) throw new Error("เอกสารไม่ครบหรือยาวเกินขนาดที่รองรับ");
  let length=doc.title.length;
  if(doc.layout && (!["portrait","landscape"].includes(doc.layout.orientation)||!Number.isFinite(doc.layout.fontSize)||doc.layout.fontSize<10||doc.layout.fontSize>24||!Number.isFinite(doc.layout.marginMm)||doc.layout.marginMm<8||doc.layout.marginMm>30))throw new Error("การตั้งค่าหน้ากระดาษจาก AI ไม่ถูกต้อง");
  for(const block of doc.blocks) {
    if(!block || !["heading","paragraph","table","signature"].includes(block.kind) || typeof block.text!=="string" || !Array.isArray(block.rows)) throw new Error("โครงสร้างเอกสารไม่ถูกต้อง");
    length+=block.text.length;
    if(block.align&&!['left','center','right','justify'].includes(block.align))throw new Error("การจัดแนวข้อความไม่ถูกต้อง");
    if(block.kind === "table") {
      if(!block.rows.length || block.rows.length>50 || !Array.isArray(block.rows[0]) || !block.rows[0].length || block.rows[0].length>12) throw new Error("ตารางต้องมี 1–12 คอลัมน์ และไม่เกิน 50 แถว");
      if(block.widths && (block.widths.length!==block.rows[0].length||block.widths.some(n=>!Number.isFinite(n)||n<=0||n>100)||Math.abs(block.widths.reduce((a,b)=>a+b,0)-100)>1))throw new Error("ความกว้างคอลัมน์ตารางไม่ถูกต้อง");
      for(const row of block.rows) {
        if(!Array.isArray(row) || row.length!==block.rows[0].length || row.some(cell=>typeof cell!=="string" || cell.length>1000)) throw new Error("ข้อมูลในตารางไม่ถูกต้อง");
        length+=row.reduce((sum,cell)=>sum+cell.length,0);
      }
    } else if(block.rows.length || block.text.length>6000) throw new Error("ย่อหน้ายาวเกินขนาดที่รองรับ");
  }
  if(length>50000) throw new Error("เอกสารยาวเกินขนาดที่รองรับ");
  return doc;
}

export function aiDocumentName(title:string):string {
  return (Array.from(title,char=>char.charCodeAt(0)<32?"_":char).join("").replace(/[\\/:*?"<>|]/g,"_").trim().slice(0,100) || "ร่างเอกสาร") + ".docx";
}
