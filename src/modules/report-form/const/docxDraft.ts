export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export const MAX_DOCX_SIZE = 10 * 1024 * 1024;
export type DocxDraft = { name: string; bytes: ArrayBuffer; savedAt: number; cloudVersion?: string; pendingCloud?: boolean };

export async function readDocxFile(file: File): Promise<ArrayBuffer> {
  if (!/\.docx$/i.test(file.name)) throw new Error("รองรับเฉพาะไฟล์ Word .docx เท่านั้น");
  if (!file.size || file.size > MAX_DOCX_SIZE) throw new Error("เลือกไฟล์ .docx ที่ไม่ว่างและมีขนาดไม่เกิน 10 MB");
  const bytes = await file.arrayBuffer();
  const header = new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 4));
  if (header[0] !== 0x50 || header[1] !== 0x4b || header[2] !== 0x03 || header[3] !== 0x04)
    throw new Error("ไฟล์นี้ไม่ใช่เอกสาร .docx ที่ถูกต้อง กรุณาเปิดใน Word แล้วบันทึกเป็น .docx ใหม่");
  if (!openHeadlessDocument(new Uint8Array(bytes)).ok)
    throw new Error("เปิดเอกสารไม่ได้ ไฟล์อาจเสียหาย เข้ารหัส หรือไม่ใช่ไฟล์ Word .docx");
  return bytes;
}
export function docxFileName(name: string) {
  const clean = Array.from(name, char => char.charCodeAt(0) < 32 ? "_" : char).join("").replace(/[\\/:*?"<>|]/g, "_").trim().slice(0, 150) || "เอกสารใหม่";
  return /\.docx$/i.test(clean) ? clean : `${clean}.docx`;
}
function openDraftDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("thaiteacher-word-drafts", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("drafts");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function deleteDocxDraft(key:string){
  const db=await openDraftDB();
  try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction("drafts","readwrite");tx.objectStore("drafts").delete(key);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}finally{db.close();}
}
export async function readDocxDraft(key: string): Promise<DocxDraft | undefined> {
  const db = await openDraftDB();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("drafts", "readonly");
      const request = tx.objectStore("drafts").get(key);
      request.onsuccess = () => resolve(request.result as DocxDraft | undefined);
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}
export async function writeDocxDraft(key: string, draft: DocxDraft) {
  if (!draft.bytes.byteLength || draft.bytes.byteLength > MAX_DOCX_SIZE) throw new Error("ร่างเอกสารต้องมีขนาดไม่เกิน 10 MB");
  const db = await openDraftDB();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("drafts", "readwrite");
      tx.objectStore("drafts").put(draft, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
import { openHeadlessDocument } from "@docx-editor.dev/core/store";
