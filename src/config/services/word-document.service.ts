import axios from "axios";
import type { User } from "firebase/auth";
import { activeDataVersion } from "../../shared/funtion/scopedStorage";
import { MAX_DOCX_SIZE, readDocxFile, type DocxDraft } from "../../modules/report-form/const/docxDraft";

export const WORD_DOCUMENT_PREFIX = "word-document:";
export type RemoteWordDraft = DocxDraft & {version: string};
const url = (viewAsUid?: string) => `${import.meta.env.VITE_API_URL ?? ""}/api/v1/schools/finance/app-state${viewAsUid ? `?viewAsUid=${encodeURIComponent(viewAsUid)}` : ""}`;
const headers = async (user: User) => ({Authorization:`Bearer ${await user.getIdToken()}`, "X-Data-Version":String(activeDataVersion())});
export async function deleteWordDocument(user:User,school:string,version:string,viewAsUid?:string){
  if(!version)throw new Error("missing_word_document_version");
  await axios.delete(url(viewAsUid),{headers:await headers(user),data:{key:WORD_DOCUMENT_PREFIX+school,expectedVersion:version}});
}
export async function readWordDocument(user: User, school: string, viewAsUid?: string): Promise<RemoteWordDraft | undefined> {
  const response = await axios.get<{values: Record<string,string>; versions: Record<string,string>}>(`${url(viewAsUid)}${viewAsUid ? "&" : "?"}withVersions=1&key=${encodeURIComponent(WORD_DOCUMENT_PREFIX+school)}`, {headers:await headers(user), thaiTeacherFresh:true});
  const key = WORD_DOCUMENT_PREFIX + school;
  if (!response.data.values[key]) return undefined;
  const data = JSON.parse(response.data.values[key]) as {format:number; name:string; base64:string; savedAt:number};
  if (data.format !== 1 || typeof data.base64 !== "string" || data.base64.length > Math.ceil(MAX_DOCX_SIZE / 3) * 4 || !response.data.versions[key]) throw new Error("invalid_word_document");
  const binary = atob(data.base64);
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  await readDocxFile(new File([bytes], "document.docx"));
  return {name:data.name, bytes:bytes.buffer, savedAt:data.savedAt, version:response.data.versions[key], cloudVersion:response.data.versions[key], pendingCloud:false};
}
export async function writeWordDocument(user: User, school: string, draft: DocxDraft, version: string, viewAsUid?: string, dataVersion = activeDataVersion()): Promise<string> {
  if (!draft.bytes.byteLength || draft.bytes.byteLength > MAX_DOCX_SIZE) throw new Error("word_document_too_large");
  const bytes = new Uint8Array(draft.bytes);
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 32768) chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 32768)));
  const response = await axios.put<{version:string}>(url(viewAsUid), {key:WORD_DOCUMENT_PREFIX + school, ...(version ? {expectedVersion:version} : {}), value:JSON.stringify({format:1,name:draft.name, savedAt:draft.savedAt, base64:btoa(chunks.join(""))})}, {headers:{...await headers(user), "X-Data-Version":String(dataVersion)}});
  return response.data.version;
}
