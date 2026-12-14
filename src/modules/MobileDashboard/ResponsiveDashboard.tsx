import {useSyncExternalStore} from 'react';
import type {ReactNode} from 'react';
import MobileDashboard from './ThaiTeacherMobileDashboard';
import type {MobileDashboardProps} from './types';
const query='(max-width: 767px)';
const subscribe=(fn:()=>void)=>{const m=window.matchMedia(query);m.addEventListener('change',fn);return()=>m.removeEventListener('change',fn)};
const snapshot=()=>window.matchMedia(query).matches;
export default function ResponsiveDashboard({desktop,mobile}:{desktop:ReactNode;mobile:MobileDashboardProps}) {const isMobile=useSyncExternalStore(subscribe,snapshot,()=>false);return isMobile?<MobileDashboard {...mobile}/>:<>{desktop}</>}
