import {createRoot} from "react-dom/client";
import Menu from "../../src/shared/MenuSidebar";
import "../../src/shared/index.css";
createRoot(document.getElementById("root")!).render(<Menu active="โครงการ" onNavigate={()=>{}} mobileOpen={new URLSearchParams(location.search).get("open")==="1"} onClose={()=>{}} displayName="ครู ตัวอย่าง" accessLabel="สมาชิก" accessState={new URLSearchParams(location.search).get("plan")==="free"?"free":"paid"} onSignOut={()=>{}} isSupperAdmin={false} unreadChatCount={Number(new URLSearchParams(location.search).get("unread")||0)}/>);
