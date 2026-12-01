import axios from "axios";

export function wordSaveError(error: unknown, stage: "document" | "local" | "load" | "cloud", localSaved: boolean): string {
  const backup = localSaved ? " ร่างในเครื่องบันทึกแล้ว" : " กรุณาดาวน์โหลด .docx เก็บไว้";
  if (stage === "document") return "เตรียมไฟล์ Word ไม่สำเร็จ ยังไม่ได้ส่ง API" + backup;
  if (stage === "local") {
    const name = error instanceof Error || error instanceof DOMException ? error.name : "";
    return (name === "QuotaExceededError" ? "พื้นที่เก็บร่างในเครื่องเต็ม" : "บันทึกร่างในเครื่องไม่สำเร็จ") + " ยังไม่ได้ส่ง API กรุณาดาวน์โหลด .docx เก็บไว้";
  }
  if (error instanceof Error && error.message === "word_version_conflict") return "ฉบับในระบบเปลี่ยนไป จึงยังไม่ส่งคำสั่งบันทึกทับ กรุณาสำรองร่างนี้แล้วเปิดฉบับในระบบ" + backup;
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const code = typeof error.response?.data?.error === "string" ? error.response.data.error : "";
    if (!status) return "เชื่อมต่อระบบไม่ได้ กรุณาตรวจอินเทอร์เน็ตแล้วกดบันทึกใหม่" + backup;
    if (status === 401) return "การเข้าสู่ระบบหมดอายุ กรุณาเข้าสู่ระบบใหม่" + backup;
    if (status === 403) return "ระบบไม่อนุญาตให้บันทึกเอกสาร กรุณาตรวจสิทธิ์และแพ็กเกจ" + backup;
    if (status === 409) return (code === "stale_school_session" ? "ข้อมูลสิทธิ์โรงเรียนเปลี่ยนแล้ว กรุณาเปิดหน้าใหม่" : "ฉบับในระบบเปลี่ยนไป กรุณาสำรองร่างนี้แล้วเปิดฉบับในระบบ") + backup;
    if (status === 413) return "ไฟล์ใหญ่เกินขนาดที่ระบบรับได้" + backup;
    return `${stage === "load" ? "โหลดฉบับในระบบ" : "บันทึกลงระบบ"}ไม่สำเร็จ (HTTP ${status})` + backup;
  }
  if (error instanceof Error && error.message === "word_document_too_large") return "ไฟล์ Word ต้องมีขนาดไม่เกิน 10 MB ยังไม่ได้ส่งคำสั่งบันทึก" + backup;
  if (error instanceof Error && error.message === "invalid_word_document") return "ฉบับในระบบมีข้อมูลไม่ถูกต้อง จึงหยุดก่อนส่งคำสั่งบันทึกทับ" + backup;
  return (stage === "load" ? "ตรวจฉบับในระบบไม่สำเร็จ ยังไม่ได้ส่งคำสั่งบันทึก" : "บันทึกลงระบบไม่สำเร็จ") + backup;
}
