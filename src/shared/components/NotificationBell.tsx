import { useCallback, useEffect, useRef, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { Bell, X } from "lucide-react";
import NotificationDetailModal from "./NotificationDetailModal";
import { auth, realtimeDb } from "../../config/firebase";
import { toast } from "../funtion/toastStore";
import { useFeedbackToast } from "../funtion/useFeedbackState";
import {
  listNotifications,
  markNotificationRead,
  subscribeNotificationSignal,
  type AppNotification,
} from "../../config/services/notifications.service";

export default function NotificationBell({ demo = false }: { demo?: boolean }) {
  const [user, setUser] = useState<User | null>(() => auth.currentUser);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<AppNotification | null>(null);
  const closeDetail=useCallback(()=>setSelected(null),[]);
  const [error, setError] = useState(false);
  useFeedbackToast(
    error ? "โหลดการแจ้งเตือนไม่สำเร็จ กรุณาลองใหม่จากกระดิ่ง" : "",
    "error",
  );
  const seenNotifications = useRef(new Set<string>());
  const notificationsReady = useRef(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const requestsRef = useRef(new Set<string>());
  const pendingRef = useRef(new Set<string>());

  useEffect(
    () =>
      onAuthStateChanged(auth, (next) => {
        setUser(next);
        setItems([]);
        setSelected(null);
        setOpen(false);
        setError(false);
        seenNotifications.current.clear();
        notificationsReady.current = false;
      }),
    [],
  );

  const refresh = useCallback(async () => {
    if (!user || demo) return;
    const uid = user.uid;
    if (requestsRef.current.has(uid)) {
      pendingRef.current.add(uid);
      return;
    }
    requestsRef.current.add(uid);
    try {
      do {
        pendingRef.current.delete(uid);
        try {
          const notifications = await listNotifications(user);
          if (auth.currentUser?.uid === uid) {
            if (notificationsReady.current) {
              const incoming = notifications.filter(
                (item) =>
                  !item.readAt && !seenNotifications.current.has(item.id),
              );
              if (incoming.length) {
                const latest = incoming.reduce((a, b) =>
                  a.createdAt > b.createdAt ? a : b,
                );
                toast.info(
                  Array.from(latest.body).slice(0,110).join('')+(Array.from(latest.body).length>110?'…':''),
                  latest.title,
                  `notification:${uid}:${latest.id}`,
                );
              }
            }
            notifications.forEach((item) =>
              seenNotifications.current.add(item.id),
            );
            notificationsReady.current = true;
            setItems(notifications);
            setError(false);
          }
        } catch {
          if (auth.currentUser?.uid === uid) setError(true);
        }
      } while (pendingRef.current.has(uid));
    } finally {
      requestsRef.current.delete(uid);
    }
  }, [user, demo]);

  useEffect(() => {
    if (!user || demo) return;
    return subscribeNotificationSignal(user, () => {
      void refresh();
    });
  }, [user, demo, refresh]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !panelRef.current?.contains(event.target)
      )
        setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const visibleItems = user && !demo ? items : [];
  const unread = visibleItems.filter((item) => !item.readAt).length;
  const read = async (item: AppNotification) => {
    if (!user || item.readAt) return;
    try {
      await markNotificationRead(user, item.id);
      setItems((previous) =>
        previous.map((entry) =>
          entry.id === item.id
            ? { ...entry, readAt: new Date().toISOString() }
            : entry,
        ),
      );
    } catch {
      setError(true);
    }
  };

  return (
    <div ref={panelRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => {
          setOpen((value) => !value);
          if (!open && !realtimeDb) void refresh();
        }}
        aria-label={
          unread
            ? `การแจ้งเตือน ยังไม่อ่าน ${unread} รายการ`
            : "เปิดการแจ้งเตือน"
        }
        aria-expanded={open}
        className="relative grid size-10 place-items-center rounded-xl text-slate-600 hover:bg-blue-50 hover:text-blue-700 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <Bell size={20} />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-slate-900">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open && (
        <section
          aria-label="การแจ้งเตือน"
          className="fixed left-3 right-3 top-20 z-50 max-h-[min(70dvh,500px)] overflow-y-auto rounded-2xl border border-slate-200 bg-white text-slate-700 shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 sm:absolute sm:left-auto sm:right-0 sm:top-12 sm:w-[360px]"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <h2 className="font-semibold text-slate-900 dark:text-white">
              การแจ้งเตือน
            </h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="ปิดการแจ้งเตือน"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X size={17} />
            </button>
          </div>
          {error && (
            <p role="alert" className="px-4 py-2 text-sm text-rose-600">
              โหลดรายการไม่สำเร็จ{" "}
              <button
                type="button"
                onClick={() => void refresh()}
                className="font-semibold underline"
              >
                ลองใหม่
              </button>
            </p>
          )}
          {!error && visibleItems.length === 0 && (
            <p className="px-4 py-6 text-center text-sm text-slate-500">
              ยังไม่มีการแจ้งเตือน
            </p>
          )}
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {setSelected(item);setOpen(false);void read(item);}}
                className="flex w-full gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70"
              >
                <span
                  aria-hidden="true"
                  className={`mt-1.5 size-2.5 shrink-0 rounded-full ${item.readAt ? "bg-slate-200 dark:bg-slate-700" : "bg-blue-500"}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex justify-between gap-2">
                    <strong className="line-clamp-2 break-words text-sm text-slate-900 dark:text-white">
                      {item.title}
                    </strong>
                    <span className="shrink-0 text-xs text-slate-400">
                      {item.category}
                    </span>
                  </span>
                  <span className="mt-1 line-clamp-2 break-words text-xs leading-5 text-slate-500 dark:text-slate-400">
                    {Array.from(item.body).slice(0,110).join('')}{Array.from(item.body).length>110?'…':''}
                  </span>
                  <span className="mt-1 block text-xs font-medium text-blue-600 dark:text-blue-300">อ่านเพิ่มเติม</span>
                  <time
                    className="mt-1 block text-[11px] text-slate-400"
                    dateTime={item.createdAt}
                  >
                    {new Date(item.createdAt).toLocaleString("th-TH", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </time>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
      {selected&&<NotificationDetailModal item={selected} onClose={closeDetail}/>}
    </div>
  );
}
