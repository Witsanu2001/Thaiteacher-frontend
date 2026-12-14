import {Moon,Sun} from "lucide-react";
import AiHeaderButton from "./AiHeaderButton";
import NotificationBell from "./NotificationBell";
export default function HeaderActions({aiAllowed=false,demo=false,dark,onToggleDark}:{aiAllowed?:boolean;demo?:boolean;dark:boolean;onToggleDark:()=>void}) {
 return (
          <div className="flex shrink-0 items-center gap-0.5 border-l border-slate-200 pl-1 dark:border-slate-700 sm:gap-1 sm:pl-2">
            {aiAllowed && !demo && <AiHeaderButton to="/finance/gimini-ai" />}
            <NotificationBell demo={demo} />
            <button type="button" onClick={onToggleDark} aria-label="เปลี่ยนธีม" title={dark ? "ใช้โหมดสว่าง" : "ใช้โหมดมืด"} className="grid size-10 shrink-0 place-items-center rounded-xl text-slate-600 transition-colors hover:bg-blue-50 hover:text-blue-700 dark:text-slate-200 dark:hover:bg-slate-800">
              {dark ? <Sun size={20} /> : <Moon size={20} />}
            </button>
          </div>
 );
}
