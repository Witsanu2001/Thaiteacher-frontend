import { useId, useRef, useState } from "react";
import { ChevronDown, X, Plus, Pencil, Trash2, Save } from "lucide-react";
import { scopedStorage } from "../../../shared/funtion/scopedStorage";

export default function ReportChoiceField({
  label,
  value,
  values,
  options,
  storageKey,
  onChange,
  multiline = false,
  inlineSelection = false,
}: {
  label: string;
  value: string;
  values?: string[];
  options: string[];
  storageKey: string;
  onChange: (value: string[]) => void;
  multiline?: boolean;
  inlineSelection?: boolean;
}) {
  const listId = useId(),
    inputId = useId(),
    inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(""),
    [open, setOpen] = useState(false),
    [query, setQuery] = useState(""),
    [active, setActive] = useState(-1);
  const [saved, setSaved] = useState<string[]>(() => {
    try {
      const data: unknown = JSON.parse(
        scopedStorage.getItem(storageKey) || "[]",
      );
      return Array.isArray(data)
        ? data.filter((item): item is string => typeof item === "string")
        : [];
    } catch {
      return [];
    }
  });
  const [hidden, setHidden] = useState<string[]>(() => {
    try {
      const data: unknown = JSON.parse(
        scopedStorage.getItem(`${storageKey}:hidden`) || "[]",
      );
      return Array.isArray(data)
        ? data.filter((item): item is string => typeof item === "string")
        : [];
    } catch {
      return [];
    }
  });
  const [editing, setEditing] = useState<string>();
  const selected = values ?? (value ? [value] : []);
  const choices = Array.from(
    new Set(
      [...options, ...saved, ...selected]
        .map((item) => item.trim())
        .filter((item) => !!item && !hidden.includes(item)),
    ),
  );
  const visible = choices.filter(
    (choice) =>
      !query || choice.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  );
  const newValue = draft.trim() && !choices.includes(draft.trim());
  function persist(next: string[], excluded: string[]) {
    setSaved(next);
    setHidden(excluded);
    try {
      scopedStorage.setItem(storageKey, JSON.stringify(next));
      scopedStorage.setItem(`${storageKey}:hidden`, JSON.stringify(excluded));
    } catch {
      /* The report also retains selected values when saved. */
    }
  }
  function commit(text = draft) {
    const next = text.trim();
    if (next) {
      onChange(
        Array.from(
          new Set(
            editing
              ? selected.map((item) => (item === editing ? next : item))
              : [...selected, next],
          ),
        ),
      );
      const excluded = Array.from(
        new Set([...hidden, ...(editing && editing !== next ? [editing] : [])]),
      ).filter((item) => item !== next);
      persist(
        Array.from(
          new Set([...saved.filter((item) => item !== editing), next]),
        ),
        excluded,
      );
    }
    setEditing(undefined);
    setDraft("");
    setQuery("");
    setActive(-1);
  }
  function edit(choice: string) {
    setEditing(choice);
    setDraft(choice);
    setQuery("");
    setActive(-1);
    inputRef.current?.focus();
    setOpen(false);
  }
  function remove(choice: string) {
    persist(
      saved.filter((item) => item !== choice),
      Array.from(new Set([...hidden, choice])),
    );
    onChange(selected.filter((item) => item !== choice));
    if (editing === choice) {
      setEditing(undefined);
      setDraft("");
    }
    setQuery("");
    setActive(-1);
  }
  function choose(choice: string) {
    commit(choice);
    setOpen(false);
  }
  function show() {
    setOpen(!editing);
    setQuery("");
    setActive(-1);
  }
  function addNew() {
    commit();
    inputRef.current?.focus();
    setOpen(true);
  }
  return (
    <div className="relative text-sm">
      <label htmlFor={inputId}>{label}</label>
      <div className="mt-1 flex items-stretch gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            id={inputId}
            ref={inputRef}
            role="combobox"
            aria-label={label}
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={
              open && active >= 0 ? `${listId}-${active}` : undefined
            }
            autoComplete="off"
            value={draft || (inlineSelection && !open && !editing ? selected[0] || "" : "")}
            maxLength={multiline ? 4000 : 300}
            placeholder="เลือกค่าเดิม หรือพิมพ์เพิ่มได้เลย"
            onFocus={show}
            onClick={show}
            onChange={(event) => {
              setDraft(event.target.value);
              setQuery(event.target.value);
              setOpen(!editing);
              setActive(-1);
            }}
            onBlur={() => {
              commit();
              setOpen(false);
              setActive(-1);
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                setOpen(true);
                setActive((index) =>
                  visible.length
                    ? event.key === "ArrowDown"
                      ? (index + 1) % visible.length
                      : index <= 0
                        ? visible.length - 1
                        : index - 1
                    : -1,
                );
              } else if (event.key === "Enter") {
                event.preventDefault();
                if (open && active >= 0 && visible[active])
                  choose(visible[active]);
                else {
                  commit();
                  setOpen(false);
                }
              } else if (event.key === "Escape") {
                event.stopPropagation();
                setOpen(false);
                setActive(-1);
                if (editing) {
                  setEditing(undefined);
                  setDraft("");
                }
              }
            }}
            className="w-full rounded-xl border border-slate-300 bg-white p-3 pr-20 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          {(draft || (inlineSelection && selected.length > 0)) && (
            <button
              type="button"
              aria-label={`ล้าง${label}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setEditing(undefined);
                setDraft("");
                setQuery("");
                if(inlineSelection)onChange([]);
                inputRef.current?.focus();
              }}
              className="absolute inset-y-0 right-11 flex w-9 items-center justify-center text-slate-500 dark:text-slate-300"
            >
              <X size={15} />
            </button>
          )}
          <button
            type="button"
            aria-label={`เปิดตัวเลือก${label}`}
            aria-expanded={open}
            aria-controls={listId}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              if (open) setOpen(false);
              else {
                inputRef.current?.focus();
                show();
              }
            }}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-500 dark:text-slate-300"
          >
            <ChevronDown size={17} />
          </button>
          {open && (
            <div
              id={listId}
              role="listbox"
              aria-multiselectable="true"
              aria-label={`ตัวเลือก${label}`}
              className="absolute left-0 top-full z-30 mt-1 max-h-52 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-600 dark:bg-slate-800"
            >
              {visible.map((choice, index) => (
                <div key={choice} className="flex items-start gap-1">
                  <button
                    id={`${listId}-${index}`}
                    type="button"
                    role="option"
                    tabIndex={-1}
                    aria-selected={selected.includes(choice)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => choose(choice)}
                    className={`min-w-0 flex-1 whitespace-pre-wrap break-words rounded-lg px-3 py-2 text-left ${index === active || selected.includes(choice) ? "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-200" : "text-slate-800 hover:bg-slate-100 dark:text-white dark:hover:bg-slate-700"}`}
                  >
                    {choice}
                  </button>
                  <button
                    type="button"
                    aria-label={`แก้ไขตัวเลือก ${label}: ${choice}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => edit(choice)}
                    className="shrink-0 p-2 text-blue-600 dark:text-blue-300"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    aria-label={`ลบตัวเลือก ${label}: ${choice}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => remove(choice)}
                    className="shrink-0 p-2 text-red-600 dark:text-red-300"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
              {newValue && !editing && (
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  aria-label={`เพิ่มและใช้ค่า ${draft.trim()}`}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(draft.trim())}
                  className="block w-full break-words rounded-lg px-3 py-2 text-left text-blue-700 hover:bg-blue-50 dark:text-blue-200 dark:hover:bg-slate-700"
                >
                  ＋ เพิ่มและใช้ “{draft.trim()}”
                </button>
              )}
              {!visible.length && !newValue && (
                <p className="px-3 py-2 text-slate-500 dark:text-slate-300">
                  พิมพ์ค่าใหม่ในช่องนี้ได้เลย
                </p>
              )}
            </div>
          )}
        </div>
        <button
          type="button"
          aria-label={
            editing ? `บันทึกการแก้ไข ${label}` : `เพิ่มค่าใหม่ ${label}`
          }
          onMouseDown={(event) => event.preventDefault()}
          onClick={addNew}
          className="flex shrink-0 items-center justify-center gap-1 rounded-xl border border-blue-200 px-3 py-2 font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-40 dark:border-blue-800 dark:text-blue-200 dark:hover:bg-blue-950"
        >
          {editing ? <Save size={16} /> : <Plus size={16} />}{" "}
          {editing ? "บันทึก" : "เพิ่ม"}
        </button>
      </div>
      {!inlineSelection && selected.length > 0 && (
        <div aria-label={`ค่าที่เลือก ${label}`} className="mt-2 space-y-2">
          <p className="text-xs font-semibold text-blue-700 dark:text-blue-200">
            เลือกแล้ว {selected.length} รายการ
          </p>
          {selected.map((choice) => (
            <div
              key={choice}
              className="flex items-start gap-2 rounded-lg bg-blue-50 px-3 py-2 text-blue-800 dark:bg-blue-950/50 dark:text-blue-200"
            >
              <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
                {choice}
              </span>
              <button
                type="button"
                aria-label={`ลบค่าที่เลือก ${label}: ${choice}`}
                onClick={() =>
                  onChange(selected.filter((item) => item !== choice))
                }
                className="shrink-0 p-0.5"
              >
                <X size={15} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
