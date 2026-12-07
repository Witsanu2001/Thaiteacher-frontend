import axios from "axios";
import type {User} from "firebase/auth";
import {readDocxFile,type DocxDraft} from "../../modules/report-form/const/docxDraft";
import type {CashbookTemplateMode} from "../../modules/income-expense/documents/cashbookTemplate";
export type LibraryTemplate={id:string;name:string;description:string;mode:CashbookTemplateMode;createdAt:string;sourceUid?:string;schoolId?:string};
const url=`${import.meta.env.VITE_API_URL??""}/api/v1/schools/finance/document-templates`;
const headers=async(user:User)=>({Authorization:`Bearer ${await user.getIdToken()}`});
export async function listLibraryTemplates(user:User,mode:CashbookTemplateMode,cursor=""){
 return (await axios.get<{items:LibraryTemplate[];nextCursor:string;canPublish:boolean}>(url,{headers:await headers(user),params:{mode,...(cursor?{cursor}:{})}})).data;
}
export async function listSchoolTemplates(user:User,mode:CashbookTemplateMode,cursor=""){
 return (await axios.get<{items:LibraryTemplate[];nextCursor:string}>(url,{headers:await headers(user),params:{mode,source:"schools",...(cursor?{cursor}:{})}})).data;
}
export async function getLibraryTemplate(user:User,template:LibraryTemplate):Promise<DocxDraft>{
 const {data}=await axios.get<{file:{name:string;base64:string;savedAt:number}}>(url,{headers:await headers(user),params:{mode:template.mode,id:template.sourceUid||template.id,...(template.sourceUid?{source:"schools"}:{})}});
 const file=data.file;if(file.base64.length>12*1024*1024)throw new Error("เทมเพลตมีขนาดใหญ่เกินไป");
 const bytes=Uint8Array.from(atob(file.base64),c=>c.charCodeAt(0));
 await readDocxFile(new File([bytes],file.name));
 return {name:file.name,bytes:bytes.buffer,savedAt:file.savedAt};
}
export async function publishLibraryTemplate(user:User,mode:CashbookTemplateMode,name:string,description:string,draft:DocxDraft){
 if(draft.bytes.byteLength>8*1024*1024)throw new Error("เทมเพลตต้องมีขนาดไม่เกิน 8 MB");
 const bytes=new Uint8Array(draft.bytes),parts:string[]=[];
 for(let i=0;i<bytes.length;i+=32768)parts.push(String.fromCharCode(...bytes.subarray(i,i+32768)));
 return (await axios.post<LibraryTemplate>(url,{name,description,file:{format:1,name:draft.name,base64:btoa(parts.join("")),savedAt:draft.savedAt}},{headers:await headers(user),params:{mode}})).data;
}
