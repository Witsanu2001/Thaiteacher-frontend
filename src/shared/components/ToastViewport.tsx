import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, CircleAlert, Info, X } from "lucide-react";
import { toastStore } from "../funtion/toastStore";

export default function ToastViewport() {
  const items = useSyncExternalStore(toastStore.subscribe, toastStore.snapshot);
  let dark = false;
  try {
    dark = localStorage.getItem("thaiteacher-theme") === "dark";
  } catch {
    /* Use the light theme. */
  }
  return createPortal(
    <div
      className={`${dark ? "dark " : ""}toast-viewport pointer-events-none fixed right-3 top-[max(5rem,env(safe-area-inset-top))] z-[180] flex w-[min(380px,calc(100vw-1.5rem))] flex-col gap-3 sm:right-4 print:hidden`}
    >
      {items.map((item) => {
        const Icon =
          item.kind === "success"
            ? CheckCircle2
            : item.kind === "error"
              ? CircleAlert
              : Info;
        const color =
          item.kind === "success"
            ? "text-emerald-600 dark:text-emerald-300"
            : item.kind === "error"
              ? "text-rose-600 dark:text-rose-300"
              : "text-blue-600 dark:text-blue-300";
        const bar =
          item.kind === "success"
            ? "bg-emerald-500"
            : item.kind === "error"
              ? "bg-rose-500"
              : "bg-blue-500";
        return (
          <aside
            key={item.id}
            role={item.kind === "error" ? "alert" : "status"}
            aria-atomic="true"
            data-leaving={item.leaving}
            className="app-toast pointer-events-auto overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <div className={`h-1 ${bar}`} />
            <div className="flex items-start gap-3 p-4">
              <Icon
                size={23}
                className={`mt-0.5 shrink-0 ${color}`}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-bold ${color}`}>
                  {item.title ||
                    (item.kind === "success"
                      ? "สำเร็จ"
                      : item.kind === "error"
                        ? "เกิดข้อผิดพลาด"
                        : "แจ้งเตือน")}
                </p>
                <p className="mt-1 max-h-44 overflow-y-auto whitespace-pre-wrap break-words text-sm leading-6 text-slate-600 dark:text-slate-300">
                  {item.message}
                </p>
              </div>
              <button
                type="button"
                aria-label="ปิดข้อความแจ้งเตือน"
                onClick={() => toastStore.dismiss(item.id)}
                className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>
          </aside>
        );
      })}
    </div>,
    document.body,
  );
}
