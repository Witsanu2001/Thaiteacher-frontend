import { useEffect, useState } from "react";
import { toastStore, type ToastKind } from "./toastStore";

export function useFeedbackToast(message: string | null | undefined, kind: ToastKind | "auto" = "info") {
  useEffect(() => {
    if (!message?.trim()) return;
    const resolved = kind !== "auto" ? kind
      : /ไม่สำเร็จ|ไม่ครบ|ผิดพลาด|ไม่ได้|ไม่ถูกต้อง|กรุณา|ต้องไม่|เกิน|ไม่ตรง/.test(message) ? "error"
      : /สำเร็จ|แล้ว|เรียบร้อย/.test(message) ? "success" : "info";
    toastStore.push(resolved, message);
  }, [message, kind]);
}
// Keep contextual messages in forms while sharing the same global notification.
export function useFeedbackState(kind: ToastKind | "auto", initial = "") {
  const [value, setValue] = useState(initial);
  useFeedbackToast(value, kind);
  return [value, setValue] as const;
}
