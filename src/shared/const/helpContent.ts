import type {NavigateFunction} from "react-router-dom";
import {pageTours} from "./tourContent";
export function helpPaths(admin=false,allowFinance=true){return Object.keys(pageTours).filter(path=>path!=="/guide"&&(path.startsWith("/admin/")?admin:(path.startsWith("/finance/")||path==="/billing")&&allowFinance));}
export function helpPathAllowed(path:string,admin=false,allowFinance=true){return helpPaths(admin,allowFinance).includes(path);}
export function helpStep(path:string,step:number,fallback=1){const count=pageTours[path]?.steps.length||0;return Number.isInteger(step)&&step>=1&&step<=count?step:Number.isInteger(fallback)&&fallback>=1&&fallback<=count?fallback:1;}
export function launchHelpTour(navigate:NavigateFunction,current:string,path:string,step=1){
 if(!pageTours[path])return;
 const index=helpStep(path,step);
 if(current===path){window.dispatchEvent(new CustomEvent("thaiteacher:start-tour",{detail:{path,step:index}}));}
 else navigate(`${path}?tour=1&tourStep=${index}`);
}
