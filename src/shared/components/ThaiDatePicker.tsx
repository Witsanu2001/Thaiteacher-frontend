import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { thaiDate } from "../funtion/thaiDate";

const months = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];
const weekdays = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
export default function ThaiDatePicker({
  value,
  onChange,
  availableDates,
  fullWidth = false,
}: {
  value: string;
  onChange: (iso: string) => void;
  availableDates?: string[];
  fullWidth?: boolean;
}) {
  const selected = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const [open, setOpen] = useState(false);
  const [host, setHost] = useState<HTMLElement>(document.body);
  const [dark, setDark] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<CSSProperties>({ position: "fixed", visibility: "hidden" });
  const [view, setView] = useState(() => ({
    year: selected ? Number(selected[1]) : new Date().getFullYear(),
    month: selected ? Number(selected[2]) - 1 : new Date().getMonth(),
  }));
  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !pickerRef.current?.contains(event.target) &&
        !popupRef.current?.contains(event.target)
      )
        setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () =>
      document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [open]);
  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const trigger = pickerRef.current?.getBoundingClientRect();
      const popup = popupRef.current;
      if (!trigger || !popup) return;
      const viewport = window.visualViewport;
      const left = viewport?.offsetLeft ?? 0;
      const top = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? window.innerWidth;
      const height = viewport?.height ?? window.innerHeight;
      if (trigger.bottom < top || trigger.top > top + height) { setOpen(false); return; }
      const panelWidth = Math.min(320, width - 16);
      const below = top + height - trigger.bottom - 8;
      const above = trigger.top - top - 8;
      const upwards = below < Math.min(popup.scrollHeight, 360) && above > below;
      const maxHeight = Math.max(0, (upwards ? above : below) - 8);
      const panelHeight = Math.min(popup.scrollHeight, maxHeight);
      setPosition({ position: "fixed", width: panelWidth, maxHeight,
        left: Math.max(left + 8, Math.min(trigger.left, left + width - panelWidth - 8)),
        top: upwards ? trigger.top - panelHeight - 8 : trigger.bottom + 8,
      });
    };
    update();
    const observer = new ResizeObserver(update);
    if (popupRef.current) observer.observe(popupRef.current);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
    };
  }, [open, view.month, view.year]);
  const move = (delta: number) => {
    const date = new Date(view.year, view.month + delta, 1);
    setView({ year: date.getFullYear(), month: date.getMonth() });
  };
  const first = new Date(view.year, view.month, 1).getDay();
  const days = new Date(view.year, view.month + 1, 0).getDate();
  const available = availableDates ? new Set(availableDates) : null;
  return (
    <div ref={pickerRef} className={`relative ${fullWidth ? "block w-full" : "inline-block"}`}>
      <button
        type="button"
        aria-label={`เลือกวันที่ ${thaiDate(value)}`}
        aria-expanded={open}
        onClick={() => {
          setHost(pickerRef.current?.closest("dialog[open]") || document.body);
          setDark(Boolean(pickerRef.current?.closest(".dark")));
          if (!open && selected)
            setView({
              year: Number(selected[1]),
              month: Number(selected[2]) - 1,
            });
          setOpen(!open);
        }}
        className={`inline-flex items-center justify-between gap-4 border border-slate-300 bg-white text-base font-medium tabular-nums dark:border-slate-700 dark:bg-slate-900 ${fullWidth ? "w-full min-w-0 rounded-xl px-3 py-2.5" : "h-12 min-w-44 rounded-lg px-4 py-3"}`}
      >
        <span>{thaiDate(value)}</span>
        <CalendarDays size={18} className="text-blue-600" />
      </button>
      {open && createPortal(
        <div ref={popupRef} role="dialog" aria-label="เลือกวันที่ในปฏิทิน" style={position}
          onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setOpen(false); pickerRef.current?.querySelector("button")?.focus(); } }}
          className={`${dark ? "dark " : ""}z-[250] overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-3 text-slate-800 shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100`}>
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              aria-label="เดือนก่อน"
              onClick={() => move(-1)}
              className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronLeft size={18} />
            </button>
            <strong className="text-sm">
              {months[view.month]} {view.year + 543}
            </strong>
            <button
              type="button"
              aria-label="เดือนถัดไป"
              onClick={() => move(1)}
              className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-sm">
            {weekdays.map((day) => (
              <span key={day} className="py-2 text-slate-500">
                {day}
              </span>
            ))}
            {Array.from({ length: first }, (_, i) => (
              <span key={`blank-${i}`} />
            ))}
            {Array.from({ length: days }, (_, i) => {
              const day = i + 1;
              const iso = `${view.year}-${String(view.month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const disabled = available !== null && !available.has(iso);
              return (
                <button
                  key={day}
                  type="button"
                  disabled={disabled}
                  aria-label={thaiDate(iso)}
                  onClick={() => {
                    onChange(iso);
                    setOpen(false);
                  }}
                  className={`rounded-lg py-2.5 ${value === iso ? "bg-blue-700 text-white" : "hover:bg-blue-50 dark:hover:bg-slate-800"} disabled:cursor-not-allowed disabled:opacity-25`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>, host
      )}
    </div>
  );
}
