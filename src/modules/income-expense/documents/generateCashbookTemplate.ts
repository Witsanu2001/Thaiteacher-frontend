import { generateAiDocument } from "../../gimini-ai/const/generateAiDocument";
import { templateFields, type CashbookTemplateMode } from "./cashbookTemplate";

async function sourceForAi(file: File) {
  if (!file.size || file.size > 8 * 1024 * 1024) throw new Error("ต้นฉบับต้องไม่ว่างและมีขนาดไม่เกิน 8 MB");
  if (!/\.docx$/i.test(file.name)) {
    if (!/\.(pdf|png|jpe?g|webp)$/i.test(file.name)) throw new Error("รองรับต้นฉบับ PDF, DOCX, PNG, JPG และ WEBP");
    return file;
  }
  if (!file.size || file.size > 8 * 1024 * 1024) throw new Error("ต้นฉบับต้องมีขนาดไม่เกิน 8 MB");
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const part = zip.file("word/document.xml");
  if (!part) throw new Error("เปิดต้นฉบับ DOCX ไม่สำเร็จ");
  const xml = await part.async("string");
  if (xml.length > 1500000 || /<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error("ต้นฉบับ DOCX ใหญ่หรือซับซ้อนเกินขนาดที่รองรับ");
  const styles = await zip.file("word/styles.xml")?.async("string") || "";
  // Keep paragraph/table/page properties so AI can inspect structure, rather
  // than sending the DOCX container as an unsupported Gemini attachment.
  const text=`ต้นฉบับ Word: ${file.name}\n${xml}\nรูปแบบ: ${styles.slice(0,30000)}`;
  if(text.length>100000)throw new Error("ต้นฉบับ Word ยาวเกินไป กรุณาเลือกเฉพาะหน้าที่จะใช้เป็นเทมเพลต หรืออัปโหลดเป็น PDF");
  return new File([text],"document-source.txt",{type:"text/plain"});
}
export async function generateCashbookTemplate(file: File, mode: CashbookTemplateMode, getAccessToken: () => Promise<string>, signal: AbortSignal, viewAsUid?: string, improvement="", extraInformation="") {
  const original = await sourceForAi(file);
  const fields = (mode === "register" ? templateFields.filter(name => ["school","fiscalYear","period","startDate","endDate","count","totalIncome","totalExpense","netAmount","closingBalance"].includes(name)) : templateFields).map(name => `{{${name}}}`).join(", ");
  const prompt = `อ่านโครงสร้างเอกสารต้นฉบับและสร้างเทมเพลตที่มีลำดับหัวข้อ ข้อความคงที่ ตาราง และส่วนลงชื่อใกล้เคียงต้นฉบับ ห้ามคัดลอกยอดเงิน ชื่อบุคคล เลขที่เอกสาร หรือวันที่ตัวอย่างเป็นค่าจริง ห้ามใส่ลายเซ็นจริง ไม่เพิ่มหัวข้อซ้ำกับชื่อเอกสาร ไม่เพิ่มคอลัมน์ที่ไม่มีในต้นฉบับ ยกเว้นผู้ใช้สั่งเพิ่มโดยตรง โดยเฉพาะลำดับ จำนวนเงินรวม และประเภทรายรับรายจ่าย หากต้นฉบับไม่มี ห้ามใส่คำอธิบายช่องข้อมูลหรือรายการรหัสในเอกสาร
${improvement ? `คำขอปรับปรุงจากผู้ใช้: ${improvement} ให้ปรับจากเทมเพลตแนบ เปลี่ยนเฉพาะที่สั่งและรักษาส่วนอื่นไว้ จับคู่คอลัมน์ที่ขอกับช่องข้อมูลที่อนุญาตตามความหมาย เช่น ผู้รับเงินหรือจ่ายให้ใช้ party เลขที่เอกสารใช้ documentNo หากไม่มีข้อมูลที่รองรับให้เว้นช่องว่าง ห้ามสร้างรหัสช่องใหม่ ห้ามเดาข้อมูล` : ""}
${extraInformation ? `ข้อมูลเพิ่มเติมที่ผู้ใช้กรอกให้ใส่ในเอกสาร: ${extraInformation}` : ""}
ช่องข้อมูลที่อนุญาต: ${fields}
school=โรงเรียน fiscalYear=ปีงบประมาณ period=ช่วงวันที่จริง startDate=วันที่เริ่มต้น endDate=วันที่สิ้นสุด count=จำนวนรายการ totalIncome/totalExpense=ยอดรวมรับและจ่าย netAmount=ผลต่างรับหักจ่าย ไม่ใช่ยอดคงเหลือ closingBalance=คงเหลือจริงตามทะเบียน balance=คงเหลือจริงของรายการ date=วันที่ documentNo=เลขที่ description=รายการ category=ประเภทเงิน account=ช่องทาง party=ผู้รับ/จ่าย amount=จำนวนเงิน note=หมายเหตุ kind=รายรับหรือรายจ่าย
${mode === "single" ? "เป็นเอกสารแยกทีละรายการ ใช้ช่องข้อมูลข้างต้นโดยตรง เช่น {{description}} และ {{amount}} ห้ามใช้ item." : "เป็นรายงานรวมตามตัวกรอง ช่องส่วนหัวใช้ school fiscalYear period startDate endDate count totalIncome totalExpense netAmount closingBalance เท่านั้น ตารางต้องมีหัวตารางและแถวต้นแบบข้อมูลหนึ่งแถว ใช้ {{item.number}}, {{item.date}}, {{item.documentNo}}, {{item.description}}, {{item.category}}, {{item.account}}, {{item.party}}, {{item.income}}, {{item.expense}}, {{item.amount}}, {{item.balance}}, {{item.note}}, {{item.kind}} ในแถวต้นแบบ เลือกคอลัมน์ที่ใกล้ต้นฉบับไม่เกิน 12 คอลัมน์ ห้ามใส่ข้อมูลธุรกรรมตัวอย่าง"}
ถ้าต้นฉบับมีระหว่างวันที่ X ถึงวันที่ Y ให้ใช้ ระหว่างวันที่ {{startDate}} ถึงวันที่ {{endDate}} ห้ามใส่ fiscalYear แทนวันที่ ห้ามตัดช่องวันที่ออก ตารางรายงานรวมให้มีแถวสุดท้ายสรุปยอดรับ {{totalIncome}} และยอดจ่าย {{totalExpense}} ตามคอลัมน์ที่ต้นฉบับมี
ช่องข้อมูลต้องอยู่ในย่อหน้าหรือเซลล์เดียวกัน ห้ามแบ่งวงเล็บข้ามย่อหน้า ไม่เพิ่มคำอธิบาย AI ในเอกสาร ไม่เปลี่ยนชื่อช่อง ไม่ใส่ Markdown ช่องที่ไม่ทราบและไม่อยู่ในรายการให้ใช้เส้นประสำหรับกรอกเอง`;
  return generateAiDocument({endpoint:`${import.meta.env.VITE_API_URL ?? ""}/api/ai/chat`,getAccessToken,viewAsUid,prompt,kind:"เทมเพลตจากเอกสารต้นฉบับ",file:original,signal,mode:"template"});
}
