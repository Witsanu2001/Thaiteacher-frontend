import {createContext,useContext} from "react";
import type {BudgetActor} from "./funtion/types";
export const ActorDisplayNamesContext=createContext<Record<string,string>>({});
export function useActorDisplayName(){
 const names=useContext(ActorDisplayNamesContext);
 return (actor:BudgetActor)=>names[actor.uid]?.trim()||actor.name||actor.email||"ไม่ทราบชื่อ";
}
