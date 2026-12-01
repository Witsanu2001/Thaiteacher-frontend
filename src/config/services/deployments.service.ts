import axios from "axios";
import type {User} from "firebase/auth";
export type HostingRelease={name:string;releaseTime:string;message:string;version:{name:string;status:string}};
export type DeploymentState={site:string;current:HostingRelease|null;previous:HostingRelease|null;releases:HostingRelease[];monitorWindowSeconds:number;rollbackTargetSeconds:number};
const url=`${import.meta.env.VITE_API_URL ?? ""}/api/v1/system/admin/deployments`;
export async function getDeployments(user:User):Promise<DeploymentState>{return (await axios.get<DeploymentState>(url,{headers:{Authorization:`Bearer ${await user.getIdToken()}`},thaiTeacherFresh:true,timeout:20000})).data;}
export async function rollbackDeployment(user:User,current:HostingRelease,previous:HostingRelease):Promise<void>{await axios.post(`${url}/rollback`,{expectedRelease:current.name,expectedPreviousVersion:previous.version.name,reason:"superAdmin requested rollback"},{headers:{Authorization:`Bearer ${await user.getIdToken()}`},timeout:45000});}
export type BackendRevision={revision:string;createdAt:string;ready:boolean;canRollback:boolean};
export type BackendDeploymentState={services:string[];service:string;etag:string;activeRevision:string;reconciling:boolean;traffic:{revision:string;percent?:number;tag?:string}[];revisions:BackendRevision[]};
export async function getBackendDeployments(user:User,service:string):Promise<BackendDeploymentState>{return (await axios.get<BackendDeploymentState>(`${url}/backend`,{params:{service},headers:{Authorization:`Bearer ${await user.getIdToken()}`},thaiTeacherFresh:true,timeout:25000})).data;}
export async function rollbackBackend(user:User,state:BackendDeploymentState,revision:string):Promise<{status?:string;rolledBack?:boolean}>{return (await axios.post(`${url}/backend/rollback`,{service:state.service,expectedEtag:state.etag,revision,reason:"superAdmin requested backend rollback"},{headers:{Authorization:`Bearer ${await user.getIdToken()}`},timeout:65000})).data;}
export function deploymentError(error:unknown):string{
 const code=axios.isAxiosError(error)?error.response?.data?.error:"";
 if(code==="backend_management_permission_denied")return "system-service ยังไม่มีสิทธิ์จัดการ Cloud Run ต้องเปิดสิทธิ์ backend rollback ก่อน";
 if(code==="backend_health_failed")return "รุ่นที่เลือกตรวจสุขภาพไม่ผ่าน จึงไม่ส่งผู้ใช้ไปยังรุ่นนั้น กรุณาโหลดสถานะล่าสุด";
 if(code==="backend_split_traffic")return "service นี้แบ่ง traffic หลายรุ่นอยู่ ต้องจัดการผ่าน Cloud Run Console";
 if(code==="backend_reconciling")return "Cloud Run กำลังปรับรุ่น กรุณารอแล้วโหลดสถานะใหม่";
 if(code==="invalid_backend_revision"||code==="backend_already_active")return "รุ่นนี้ไม่ใช่ revision เก่าที่พร้อมใช้งาน กรุณาโหลดสถานะล่าสุด";
 if(code==="backend_management_unavailable"||code==="backend_rollback_not_confirmed")return "ยังยืนยันผล backend ไม่ได้ กรุณาโหลดสถานะล่าสุดก่อนสั่งซ้ำ";
 if(code==="hosting_management_permission_denied")return "บัญชีบริการ system-service ยังไม่มีสิทธิ์อ่านหรือย้อนรุ่น Firebase Hosting";
 if(code==="deployment_changed")return "มีรุ่นใหม่เข้ามาระหว่างทำรายการ กรุณาโหลดสถานะล่าสุดก่อนย้อนกลับ";
 if(code==="rollback_busy")return "มีผู้ดูแลกำลังย้อนรุ่นอยู่ กรุณารอสักครู่แล้วโหลดสถานะใหม่";
 if(axios.isAxiosError(error)&&error.response?.status===404)return "หลังบ้านยังไม่รองรับการจัดการ deploy ต้องอัปเดต system-service ก่อน";
 if(axios.isAxiosError(error)&&error.response?.status===403)return "เฉพาะ superAdmin เท่านั้นที่จัดการ deploy ได้";
 return "ทำรายการ deploy ไม่สำเร็จ กรุณาโหลดสถานะล่าสุดก่อนลองใหม่";
}
