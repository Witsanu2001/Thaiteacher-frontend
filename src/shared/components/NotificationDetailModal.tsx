import {useEffect, useId, useRef} from 'react';
import {X} from 'lucide-react';
import type {AppNotification} from '../../config/services/notifications.service';
import ModalPortal from './ModalPortal';

export default function NotificationDetailModal({item,onClose}:{item:AppNotification;onClose:()=>void}) {
  const titleId=useId();
  const closeRef=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    const previous=document.activeElement;
    const overflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    closeRef.current?.focus();
    const key=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){event.preventDefault();onClose();}
      // The close button is the only interactive control in this reading dialog.
      if(event.key==='Tab'){event.preventDefault();closeRef.current?.focus();}
    };
    document.addEventListener('keydown',key);
    return()=>{document.removeEventListener('keydown',key);document.body.style.overflow=overflow;if(previous instanceof HTMLElement&&previous.isConnected)previous.focus();};
  },[onClose]);
  return <ModalPortal><div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4" onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
    <section role="dialog" aria-modal="true" aria-labelledby={titleId} className="flex max-h-[85dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-700 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
      <header className="flex items-start justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
        <div className="min-w-0"><p className="mb-1 text-xs text-blue-600 dark:text-blue-300">{item.category}</p><h2 id={titleId} className="break-words text-lg font-semibold text-slate-900 dark:text-white">{item.title}</h2><time dateTime={item.createdAt} className="mt-2 block text-xs text-slate-500 dark:text-slate-400">{new Date(item.createdAt).toLocaleString('th-TH',{dateStyle:'medium',timeStyle:'short'})}</time></div>
        <button ref={closeRef} type="button" onClick={onClose} aria-label="ปิดรายละเอียดการแจ้งเตือน" className="shrink-0 rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"><X size={20}/></button>
      </header>
      <div className="overflow-y-auto whitespace-pre-wrap break-words p-5 text-sm leading-7 [overflow-wrap:anywhere]">{item.body}</div>
    </section>
  </div></ModalPortal>;
}
