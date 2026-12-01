import { useEffect, useRef } from "react";
import type { User } from "firebase/auth";
import { subscribeSupportMessages } from "../../config/services/customer.service";
import { toast } from "../funtion/toastStore";
type Props = { user: User; onUnreadCountChange: (count: number) => void };
export default function SupportChatNotifications({
  user,
  onUnreadCountChange,
}: Props) {
  const seenMessageIds = useRef(new Set<string>());
  const initialized = useRef(false);
  useEffect(() => {
    initialized.current = false;
    seenMessageIds.current.clear();
    return subscribeSupportMessages(user, (messages) => {
      const incoming = messages.filter(
        (message) => message.senderRole === "support",
      );
      onUnreadCountChange(incoming.filter((message) => !message.readAt).length);
      if (initialized.current) {
        const fresh = incoming.filter(
          (message) => !seenMessageIds.current.has(message.id),
        );
        if (fresh.length) {
          const latest = fresh.reduce((a, b) =>
            a.createdAt > b.createdAt ? a : b,
          );
          toast.info(
            latest.text || "ส่งไฟล์แนบมาให้",
            "ข้อความใหม่จากทีม ThaiTeacher",
            `support:${user.uid}:${latest.id}`,
          );
        }
      }
      incoming.forEach((message) => seenMessageIds.current.add(message.id));
      initialized.current = true;
    });
  }, [user, onUnreadCountChange]);
  return null;
}
