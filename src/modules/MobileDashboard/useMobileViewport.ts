import {useSyncExternalStore} from 'react';
const query='(max-width: 767px)';
const subscribe=(fn:()=>void)=>{const media=window.matchMedia(query);media.addEventListener('change',fn);return()=>media.removeEventListener('change',fn)};
export default function useMobileViewport(){return useSyncExternalStore(subscribe,()=>window.matchMedia(query).matches,()=>false)}
