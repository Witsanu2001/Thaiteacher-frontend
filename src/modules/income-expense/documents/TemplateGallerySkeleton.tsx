export function TemplateThumbnailSkeleton(){
 return <div aria-hidden="true" className="mb-4 flex h-72 w-full justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 p-3 dark:border-slate-700 dark:bg-slate-950">
  <div className="h-full w-full max-w-64 space-y-4 bg-white px-5 py-6 shadow dark:bg-slate-900">
   <div className="loading-skeleton mx-auto h-2 w-2/3 rounded bg-slate-200 dark:bg-slate-700"/>
   <div className="loading-skeleton mx-auto h-1.5 w-1/2 rounded bg-slate-200 dark:bg-slate-700"/>
   <div className="border border-slate-200 dark:border-slate-700"><div className="loading-skeleton h-5 bg-slate-200 dark:bg-slate-700"/>{Array.from({length:4},(_,i)=><div key={i} className="grid h-5 grid-cols-4 divide-x divide-slate-200 border-t border-slate-200 dark:divide-slate-700 dark:border-slate-700">{Array.from({length:4},(_,j)=><span key={j}/>)}</div>)}</div>
  </div>
 </div>;
}
export default function TemplateGallerySkeleton({label="กำลังโหลดเทมเพลต…"}:{label?:string}){
 return <div role="status" aria-label={label} className="grid min-w-0 gap-3 sm:grid-cols-2"><span className="sr-only">{label}</span>
  {[0,1].map(i=><div key={i} aria-hidden="true" className="min-w-0 rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
   <TemplateThumbnailSkeleton/>
   <div className="loading-skeleton h-5 w-2/3 rounded bg-slate-200 dark:bg-slate-700"/>
   <div className="loading-skeleton mb-3 mt-2 h-4 w-4/5 rounded bg-slate-200 dark:bg-slate-700"/>
   <div className="flex gap-2"><div className="loading-skeleton h-10 w-24 rounded-lg bg-slate-200 dark:bg-slate-700"/><div className="loading-skeleton h-10 w-32 rounded-lg bg-slate-200 dark:bg-slate-700"/></div>
  </div>)}
 </div>;
}
