import {createRoot} from "react-dom/client";
import type {User} from "firebase/auth";
import PaymentPage from "../../src/modules/payments/PaymentPage";
import AdminPaymentsPanel from "../../src/modules/admin-users/components/AdminPaymentsPanel";
import "../../src/shared/index.css";
const user={uid:"fixture",email:"fixture@example.test",getIdToken:async()=>"fixture-token"} as User;
const admin=new URLSearchParams(location.search).has("admin");
createRoot(document.getElementById("root")!).render(admin?<AdminPaymentsPanel user={user} onUserUpdated={()=>{}}/>:<PaymentPage user={user} profile={{displayName:"ครูทดสอบ",email:"fixture@example.test",schoolName:"โรงเรียนทดสอบ"}} accessLabel="ทดลองใช้" accessState="trial" onSignOut={()=>{}} onRefreshAccess={async()=>{}}/>);
