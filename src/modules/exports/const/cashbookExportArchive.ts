import type { User } from "firebase/auth";
import { readWordDocument, writeWordDocument } from "../../../config/services/word-document.service";
import { readDocxDraft, writeDocxDraft, type DocxDraft } from "../../report-form/const/docxDraft";
import { activeDataVersion } from "../../../shared/funtion/scopedStorage";
import { recordReportExport, type ReportExportRecord } from "../../../shared/funtion/reportExportArchive";
import { defaultExportConfig } from "../../../shared/funtion/exportFormConfig";
export async function archiveCashbookExport({ user, viewAsUid, school, date, period, name, format, bytes }: { user: User; viewAsUid?: string; school: string; date: string; period: string; name: string; format: "PDF" | "Word" | "Print"; bytes: Uint8Array }) {
    const id = crypto.randomUUID(), docxKey = `cashbook-export:${id}:school`, localKey = `archived-word:${user.uid}:${viewAsUid || "self"}:${activeDataVersion()}:${id}`;
    const draft: DocxDraft = { name, bytes: new Uint8Array(bytes).buffer, savedAt: Date.now() };
    const results = await Promise.allSettled([writeDocxDraft(localKey, draft), writeWordDocument(user, docxKey, draft, "", viewAsUid)]);
    if (results.every(result => result.status === "rejected")) throw new Error("เก็บฉบับส่งออกไม่สำเร็จ");
    const saved = recordReportExport({ school, date, format, rows: [], layout: null, config: defaultExportConfig, kind: "cashbook", name, period, docxKey, localKey, localOnly: results[1].status === "rejected" });
    if (!saved) throw new Error("บันทึกรายการประวัติไม่สำเร็จ");
    return { localOnly: results[1].status === "rejected" };
}
export async function readCashbookExport(item: ReportExportRecord, user?: User, viewAsUid?: string) {
    if (user && item.docxKey && !item.localOnly) { try { const remote = await readWordDocument(user, item.docxKey, viewAsUid); if (remote) return remote; } catch {/* A local exact copy remains usable when offline. */ } }
    const local = item.localKey ? await readDocxDraft(item.localKey) : undefined;
    if (!local) throw new Error("ไม่พบฉบับเอกสารที่เก็บไว้ หากส่งออกตอนออฟไลน์ให้เปิดจากเครื่องเดิม");
    return local;
}
