import type {CashbookEntry} from "../../../shared/funtion/types";
export type DocumentDateMode="all"|"month"|"range";
export function documentDateRange(mode:DocumentDateMode,month:string,start:string,end:string){
 if(mode==="all")return undefined;
 if(mode==="range")return {start,end};
 if(!/^\d{4}-\d{2}$/.test(month))return {start:"",end:""};
 const [year,m]=month.split("-").map(Number);
 return {start:`${month}-01`,end:`${month}-${new Date(Date.UTC(year,m,0)).getUTCDate()}`};
}
export function filterDocumentEntries(entries:CashbookEntry[],category:string,range?:{start:string;end:string},sortOrder:"newest"|"oldest"="newest"){
 return entries.filter(entry=>(!category||entry.category===category)&&(!range||(entry.date>=range.start&&entry.date<=range.end))).sort((a,b)=>(sortOrder==="newest"?-1:1)*(a.date.localeCompare(b.date)||(a.createdAt||"").localeCompare(b.createdAt||"")||a.id.localeCompare(b.id)));
}
