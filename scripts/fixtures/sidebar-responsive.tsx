import {createRoot} from "react-dom/client";
import Menu from "../../src/shared/MenuSidebar";
import "../../src/shared/index.css";
createRoot(document.getElementById("root")!).render(<Menu active="โครงการ" onNavigate={()=>{}} mobileOpen={false} onClose={()=>{}} displayName="ครู ตัวอย่าง" accessLabel="สมาชิก" accessState="paid" onSignOut={()=>{}} isSupperAdmin={false}/>);
