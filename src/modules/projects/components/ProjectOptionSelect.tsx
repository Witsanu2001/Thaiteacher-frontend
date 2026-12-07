import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { scopedStorage } from "../../../shared/funtion/scopedStorage";
import { toast } from "../../../shared/funtion/toastStore";

const clean = (value: string) => value.trim().replace(/\s+/g, " ");
const normalized = (value: string) => clean(value).toLocaleLowerCase("th");
function unique(values: string[]) {
  const seen = new Set<string>();
  return values.map(clean).filter(value => {
    const key = normalized(value);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
function saved(key?: string): string[] {
  try {
    const data = JSON.parse(key ? scopedStorage.getItem(key) || "[]" : "[]");
    return Array.isArray(data) ? data.filter((item): item is string => typeof item === "string") : [];
  } catch { return []; }
}

export default function ProjectOptionSelect({ label, value, options = [], storageKey, onChange, disabled = false }: {
  label: string;
  value: string;
  options?: string[];
  storageKey?: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const [custom, setCustom] = useState(() => saved(storageKey));
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(-1);
  const choices = unique([...options, ...custom, value]).sort((a, b) => a.localeCompare(b, "th"));
  const matches = choices.filter(item => query === null || normalized(item).includes(normalized(query)));
  const name = clean(query ?? value);
  const choose = (next: string) => {
    onChange(next);
    setQuery(null);
    setOpen(false);
    setActive(-1);
  };
  const add = () => {
    if (!name || disabled) return;
    const existing = choices.find(item => normalized(item) === normalized(name));
    if (!existing) {
      const next = unique([...saved(storageKey), ...custom, name]);
      try {
        if (storageKey) scopedStorage.setItem(storageKey, JSON.stringify(next));
        setCustom(next);
      } catch {
        toast.error("บันทึกตัวเลือกใหม่ไม่สำเร็จ กรุณาลองใหม่");
        return;
      }
    }
    choose(existing || name);
  };
  return <div className="relative min-w-0" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setOpen(false);
      setQuery(null);
      setActive(-1);
    }
  }}>
    <label htmlFor={id} className="block">{label}</label>
    <div className="relative mt-1">
      <input id={id} role="combobox" aria-autocomplete="list" aria-expanded={open}
        aria-controls={`${id}-options`} aria-activedescendant={open && active >= 0 ? `${id}-option-${active}` : undefined}
        disabled={disabled} value={query ?? value} placeholder={`เลือกหรือพิมพ์${label}`}
        onFocus={() => { setOpen(true); setActive(-1); }}
        onClick={() => setOpen(true)}
        onChange={event => { setQuery(event.target.value); setOpen(true); setActive(-1); }}
        onKeyDown={event => {
          if (event.key === "Escape") {
            event.stopPropagation(); setOpen(false); setQuery(null); setActive(-1);
          } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault(); setOpen(true);
            setActive(index => event.key === "ArrowDown" ? Math.min(index + 1, matches.length) : Math.max(index - 1, 0));
          } else if (event.key === "Enter" && open) {
            event.preventDefault();
            if (active > 0) choose(matches[active - 1]); else add();
          }
        }}
        className="w-full min-w-0 rounded-xl border border-slate-200 bg-white py-2.5 pl-3 pr-10 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800" />
      <ChevronDown size={18} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
    </div>
    {open && <div id={`${id}-options`} role="listbox" aria-label={label}
      className="absolute inset-x-0 top-full z-30 mt-1 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-800">
      <button id={`${id}-option-0`} role="option" aria-selected={active === 0} type="button"
        disabled={!name || disabled} onMouseDown={event => event.preventDefault()} onClick={add}
        className={`block w-full rounded-lg px-3 py-2 text-left font-semibold text-blue-700 disabled:opacity-40 dark:text-blue-300 ${active === 0 ? "bg-blue-100 dark:bg-blue-900" : "hover:bg-blue-50 dark:hover:bg-slate-700"}`}>
        ＋ เพิ่มใหม่
      </button>
      {matches.map((item, index) => <button key={item} id={`${id}-option-${index + 1}`} role="option"
        aria-selected={active === index + 1} type="button" disabled={disabled}
        onMouseDown={event => event.preventDefault()} onClick={() => choose(item)}
        className={`block w-full break-words rounded-lg px-3 py-2 text-left ${active === index + 1 ? "bg-blue-100 dark:bg-blue-900" : "hover:bg-slate-100 dark:hover:bg-slate-700"}`}>{item}</button>)}
    </div>}
  </div>;
}
