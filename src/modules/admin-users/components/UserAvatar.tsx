import {useState} from "react";
export default function UserAvatar({name,email,photoURL}:{name:string;email:string;photoURL?:string}) {
 const [failed,setFailed]=useState<string>();
 return <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-orange-100 font-semibold text-orange-800 dark:bg-orange-950 dark:text-orange-200">
 {photoURL?.startsWith("https://")&&failed!==photoURL ? <img src={photoURL} alt={`รูปโปรไฟล์ ${name||email}`} className="size-full object-cover" loading="lazy" referrerPolicy="no-referrer" onError={()=>setFailed(photoURL)}/> : <span aria-label={`รูปแทน ${name||email}`}>{(name||email||"?").trim().charAt(0)}</span>}
 </span>;
}
