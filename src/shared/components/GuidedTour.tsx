import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { ArrowLeft, ArrowRight, BookOpen, X } from "lucide-react";
import { pageTours } from "../const/tourContent";
import type { User } from "firebase/auth";
import { markOnboarding } from "../../config/services/users.service";

type Box = { top: number; left: number; width: number; height: number };

function visibleTarget(name?: string): HTMLElement | null {
  if (!name) return null;
  const selector =
    name === "contact-compose"
      ? '[aria-label="พิมพ์ข้อความ"]'
      : `[data-tour="${name}"]`;
  return (
    [...document.querySelectorAll<HTMLElement>(selector)].find((element) => {
      const rect = element.getBoundingClientRect();
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        getComputedStyle(element).visibility !== "hidden"
      );
    }) ?? null
  );
}

export default function GuidedTour({
  accountKey,
  dark = false,
  autoStart = true,
  aiAllowed = false,
  mode = "teacher",
  user,
  completedTours,
}: {
  accountKey: string;
  dark?: boolean;
  autoStart?: boolean;
  aiAllowed?: boolean;
  mode?: "teacher" | "admin";
  user?: User;
  completedTours?: Record<string, boolean>;
}) {
  const location = useLocation();
  const page = pageTours[location.pathname];
  const query=new URLSearchParams(location.search);
  const tourSearch=new URLSearchParams(["tour","tourTarget","tourStep"].flatMap(key=>query.has(key)?[[key,query.get(key)!]]:[])).toString();
  const storageKey = `thaiteacher-page-tour-v1:${mode}:${accountKey}:${location.pathname}`;
  const [requested, setRequested] = useState(false);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [box, setBox] = useState<Box | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (
      !user ||
      !location.pathname.startsWith("/finance/") ||
      !page ||
      completedTours?.[location.pathname.slice("/finance/".length)]
    )
      return;
    try {
      if (localStorage.getItem(storageKey)) {
        void markOnboarding(
          user,
          "tour",
          location.pathname.slice("/finance/".length),
        ).catch(() => undefined);
      }
    } catch {
      /* Local storage may be blocked. */
    }
  }, [user, page, completedTours, location.pathname, storageKey]);

  useEffect(() => {
    const start = (event:Event) => {
      const detail=(event as CustomEvent<{path?:string;target?:string;step?:number}>).detail;
      if(detail?.path&&detail.path!==location.pathname)return;
      const desired=detail?.step;
      const exact=typeof desired==="number"&&Number.isInteger(desired)&&desired>=1&&desired<=(page?.steps.length||0)?desired-1:undefined;
      const step=exact??(detail?.target?page?.steps.findIndex(item=>item.target===detail.target)??-1:0);
      setIndex(Math.max(0,step));
      setRequested(true);
    };
    window.addEventListener("thaiteacher:start-tour", start);
    return () => window.removeEventListener("thaiteacher:start-tour", start);
  }, [location.pathname,page]);

  useEffect(() => {
    const reset = window.setTimeout(() => {
      setOpen(false);
      setRequested(false);
      setIndex(0);
      setBox(null);
    }, 0);
    if (!page) return () => window.clearTimeout(reset);
    const timer = window.setTimeout(() => {
      if (new URLSearchParams(tourSearch).get("tour") === "1") {
        const target=new URLSearchParams(tourSearch).get("tourTarget");
        const requestedStep=Number(new URLSearchParams(tourSearch).get("tourStep"));
        const step=Number.isInteger(requestedStep)&&requestedStep>=1&&requestedStep<=page.steps.length?requestedStep-1:target?page.steps.findIndex(item=>item.target===target):0;
        setIndex(Math.max(0,step));setRequested(true);
      }
      else if (autoStart) {
        try {
          if (
            !completedTours?.[location.pathname.slice("/finance/".length)] &&
            !localStorage.getItem(storageKey)
          )
            setRequested(true);
        } catch {
          setRequested(true);
        }
      }
    }, 250);
    return () => {
      window.clearTimeout(reset);
      window.clearTimeout(timer);
    };
  }, [
    location.pathname,
    tourSearch,
    accountKey,
    autoStart,
    mode,
    storageKey,
    page,
    completedTours,
  ]);

  useEffect(() => {
    if (!requested || !page || open) return;
    const launch = () => {
      if (!visibleTarget(page.steps[0]?.target) && !visibleTarget("page-title"))
        return;
      setOpen(true);
      setRequested(false);
    };
    launch();
    const observer = new MutationObserver(launch);
    observer.observe(document.body, { childList: true, subtree: true });
    const fallback = window.setTimeout(() => {
      setOpen(true);
      setRequested(false);
    }, 5000);
    return () => {
      observer.disconnect();
      window.clearTimeout(fallback);
    };
  }, [requested, page, open]);

  const current = page?.steps[index];
  useEffect(()=>{
    if(!open)return;
    const marked=new Map<HTMLButtonElement,string|null>();
    const scan=()=>{
      for(const button of document.querySelectorAll<HTMLButtonElement>("button")){
        if(button.closest("[data-tour-coach]"))continue;
        const primary=[...button.classList].some(name=>/^bg-blue-(500|600|700|800)$/.test(name));
        if(primary){
          if(!marked.has(button))marked.set(button,button.getAttribute("aria-disabled"));
          button.setAttribute("data-tour-action-blocked","");button.setAttribute("aria-disabled","true");
        }else if(marked.has(button)){
          button.removeAttribute("data-tour-action-blocked");const previous=marked.get(button);if(previous===null)button.removeAttribute("aria-disabled");else if(previous!==undefined)button.setAttribute("aria-disabled",previous);marked.delete(button);
        }
      }
    };
    const block=(event:Event)=>{
      if(!(event.target instanceof Element)||event.target.closest("[data-tour-coach]"))return;
      if(event.type==="submit"||event.target.closest("[data-tour-action-blocked]")){event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();}
    };
    const keys=(event:KeyboardEvent)=>{if(event.key==="Enter"||event.key===" ")block(event);};
    scan();const observer=new MutationObserver(scan);observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["class"]});
    document.addEventListener("click",block,true);document.addEventListener("submit",block,true);document.addEventListener("keydown",keys,true);
    return()=>{observer.disconnect();document.removeEventListener("click",block,true);document.removeEventListener("submit",block,true);document.removeEventListener("keydown",keys,true);for(const [button,previous] of marked){button.removeAttribute("data-tour-action-blocked");if(previous===null)button.removeAttribute("aria-disabled");else button.setAttribute("aria-disabled",previous);}};
  },[open]);
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("thaiteacher:tour-active", {
        detail: { active: open, path: location.pathname },
      }),
    );
    return () => {
      window.dispatchEvent(
        new CustomEvent("thaiteacher:tour-active", {
          detail: { active: false, path: location.pathname },
        }),
      );
    };
  }, [open, location.pathname]);
  useEffect(() => {
    if (open && current)
      window.dispatchEvent(
        new CustomEvent("thaiteacher:tour-step", {
          detail: {
            path: location.pathname,
            target: current.target,
            title: current.title,
          },
        }),
      );
  }, [open, current, location.pathname]);
  useEffect(() => {
    if (!open || !current) return;
    const modalStep =
      (location.pathname === "/finance/school-finance" &&
        ["add-day", "balance-cell", "edit-form"].includes(
          current.target || "",
        )) ||
      (location.pathname === "/finance/income-expense" &&
        ["บันทึกรายรับ", "บันทึกรายจ่าย"].includes(current.title)) ||
      (location.pathname === "/finance/vouchers" &&
        current.title === "เปิดดูหลักฐาน");
    const targetName = modalStep ? "tour-active-modal" : current.target;
    let target =
      visibleTarget(targetName) ??
      visibleTarget(current.target) ??
      visibleTarget("page-title");
    const update = () => {
      if (!target?.isConnected) {
        setBox(null);
        return;
      }
      const rect = target.getBoundingClientRect();
      setBox({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      });
    };
    const alignTarget = () => {
      if (modalStep || !target) return;
      const rect = target.getBoundingClientRect();
      const margin =
        rect.height > window.innerHeight * 0.55
          ? 12
          : Math.min(180, window.innerHeight * 0.22);
      const previous = target.style.scrollMarginTop;
      target.style.scrollMarginTop = `${margin}px`;
      target.scrollIntoView({
        block: "start",
        inline: "nearest",
        behavior: "auto",
      });
      target.style.scrollMarginTop = previous;
    };
    alignTarget();
    update();
    const settle = window.setTimeout(update, 400);
    const observer = new MutationObserver(() => {
      const preferred = visibleTarget(targetName);
      if (target?.isConnected && target === preferred) return;
      target =
        preferred ??
        visibleTarget(current.target) ??
        visibleTarget("page-title");
      alignTarget();
      update();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    nextRef.current?.focus();
    return () => {
      window.clearTimeout(settle);
      observer.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [current, open, location.pathname]);

  const finish = () => {
    try {
      localStorage.setItem(storageKey, new Date().toISOString());
    } catch {
      /* Can replay from the header. */
    }
    if (user && location.pathname.startsWith("/finance/")) {
      void markOnboarding(
        user,
        "tour",
        location.pathname.slice("/finance/".length),
      ).catch((error) => console.error("Could not save tour progress", error));
    }
    setOpen(false);
    setRequested(false);
    setBox(null);
  };
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!open || !page || !current) return null;
  const viewportWidth = window.visualViewport?.width ?? window.innerWidth;
  const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
  // A fixed 410px coach cannot fit next to a scaled modal. Size it to the
  // actual free space first, and keep enough height for the explanation.
  const modalStep =
    (location.pathname === "/finance/school-finance" &&
      ["add-day", "balance-cell", "edit-form"].includes(current.target || "")) ||
    (location.pathname === "/finance/income-expense" &&
      ["บันทึกรายรับ", "บันทึกรายจ่าย"].includes(current.title)) ||
    (location.pathname === "/finance/vouchers" && current.title === "เปิดดูหลักฐาน");
  const modalElement = modalStep ? visibleTarget("tour-active-modal") : null;
  const modalRect = modalElement?.getBoundingClientRect();
  const spotlight = modalRect
    ? {top:modalRect.top,left:modalRect.left,width:modalRect.width,height:modalRect.height}
    : box;
  const margin=12,gap=16;
  const leftSpace=spotlight?Math.max(0,spotlight.left-margin-gap):0;
  const rightSpace=spotlight?Math.max(0,viewportWidth-spotlight.left-spotlight.width-margin-gap):0;
  const beside=!!spotlight&&Math.max(leftSpace,rightSpace)>=220;
  const onRight=rightSpace>=leftSpace;
  const width=beside?Math.min(410,onRight?rightSpace:leftSpace):Math.min(410,viewportWidth-margin*2);
  const side=beside&&spotlight?(onRight?spotlight.left+spotlight.width+gap:spotlight.left-width-gap):null;
  const left=side??Math.max(margin,Math.min(spotlight?spotlight.left+spotlight.width/2-width/2:(viewportWidth-width)/2,viewportWidth-width-margin));
  const spaceAbove=spotlight?Math.max(0,spotlight.top-margin-gap):0;
  const spaceBelow=spotlight?Math.max(0,viewportHeight-spotlight.top-spotlight.height-margin-gap):0;
  const stacked=!!modalRect&&!beside;
  const coachHeight=beside?Math.min(560,viewportHeight-margin*2):stacked?Math.min(360,viewportHeight*0.55):Math.min(420,Math.max(240,spaceAbove,spaceBelow),viewportHeight-margin*2);
  const top=beside&&spotlight?Math.max(margin,Math.min(spotlight.top+20,viewportHeight-coachHeight-margin))
    :stacked?viewportHeight-coachHeight-margin
    :spotlight&&spaceAbove>=coachHeight?spotlight.top-coachHeight-gap
    :spotlight&&spaceBelow>=coachHeight?spotlight.top+spotlight.height+gap
    :Math.max(margin,viewportHeight-coachHeight-margin);
  return createPortal(
    <div
      className={`pointer-events-none fixed inset-0 z-[120] text-slate-900 ${dark ? "dark" : ""}`}
      role="presentation"
    >
      {!spotlight && <div className="absolute inset-0 bg-slate-950/70" />}
      {spotlight && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-xl border-2 border-sky-400"
          style={{
            top: Math.max(2, spotlight.top - 5),
            left: Math.max(2, spotlight.left - 5),
            width: spotlight.width + 10,
            height: spotlight.height + 10,
            boxShadow:
              "0 0 0 9999px rgba(2, 6, 23, 0.72), 0 0 0 4px rgba(56, 189, 248, 0.28)",
          }}
        />
      )}
      <section
        data-tour-coach
        role="dialog"
        aria-modal="false"
        aria-labelledby="tour-title"
        aria-describedby="tour-description"
        className="pointer-events-auto fixed z-[2] flex flex-col overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        style={{ top, left, width, maxHeight: coachHeight }}
      >
        <div className="min-h-0 overflow-y-auto p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 dark:text-blue-300">
              <BookOpen size={15} />
              {page.name} · {index + 1}/{page.steps.length}
            </span>
            <button
              type="button"
              onClick={finish}
              aria-label="ปิดคำแนะนำ"
              className="shrink-0 rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X size={19} />
            </button>
          </div>
          <div className="mt-3 flex gap-1" aria-hidden="true">
            {page.steps.map((_, stepIndex) => (
              <span
                key={stepIndex}
                className={`h-1.5 flex-1 rounded-full ${stepIndex <= index ? "bg-blue-600" : "bg-slate-200 dark:bg-slate-700"}`}
              />
            ))}
          </div>
          {aiAllowed&&<button type="button" onClick={()=>{
            setOpen(false);setRequested(false);setBox(null);
            window.setTimeout(()=>window.dispatchEvent(new CustomEvent("thaiteacher:open-help",{detail:{path:location.pathname,step:index+1,question:`ช่วยอธิบายขั้นตอนที่ ${index+1}: ${current?.title} ให้เข้าใจง่ายขึ้น`}})),0);
          }} className="mt-3 text-left text-sm font-semibold text-blue-700 dark:text-blue-300">ไม่เข้าใจขั้นตอนนี้ · ถาม AI</button>}
          <h2 id="tour-title" className="mt-4 text-lg font-bold">
            {current.title}
          </h2>
          <p
            id="tour-description"
            className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300"
          >
            {current.description}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-white px-5 py-3 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={finish}
            className="text-sm font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white"
          >
            ข้ามหน้านี้
          </button>
          <div className="flex gap-2">
            {index > 0 && (
              <button
                type="button"
                onClick={() => setIndex(index - 1)}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200 px-3 text-sm font-semibold dark:border-slate-700"
              >
                <ArrowLeft size={15} /> ย้อนกลับ
              </button>
            )}
            <button
              ref={nextRef}
              type="button"
              onClick={() =>
                index === page.steps.length - 1 ? finish() : setIndex(index + 1)
              }
              className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
            >
              {index === page.steps.length - 1 ? "เสร็จสิ้น" : "ถัดไป"}
              {index < page.steps.length - 1 && <ArrowRight size={15} />}
            </button>
          </div>
        </div>
      </section>
    </div>,
    document.body,
  );
}
