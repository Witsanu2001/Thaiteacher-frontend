import { type ReactNode } from "react";
import { useModalViewport } from "../funtion/useModalViewport";
import { createPortal } from "react-dom";

// Render outside page transforms and scroll containers. Keep React context and
// event handlers intact, including nested dialogs and financial form drafts.
export default function ModalPortal({ children }: { children: ReactNode }) {
  useModalViewport();
  const dark = localStorage.getItem("thaiteacher-theme") === "dark" || Boolean(document.querySelector("#root .dark"));
  return createPortal(<div data-modal-viewport className={dark ? "dark text-slate-200" : "text-slate-700"}>{children}</div>, document.body);
}
