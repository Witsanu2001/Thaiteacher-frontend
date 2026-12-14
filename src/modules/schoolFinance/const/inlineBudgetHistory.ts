import type {BalanceRow} from "../../../shared/funtion/types";
import type {BudgetHistoryEvent,BudgetChange} from "../../../config/services/budget-history.service";
export function isBudgetContentChange(change:BudgetChange){
 const {before,after}=change;
 return !!before&&!!after&&(change.rowId||before.name===after.name)&&
   (before.cash!==after.cash||before.bank!==after.bank||before.government!==after.government||(before.note??"")!==(after.note??""));
}
export function latestAmountChange(row:BalanceRow,field:"cash"|"bank"|"government",events:BudgetHistoryEvent[]){
 const financial=new Set(["cashbook","loan_approval","loan_repayment","project_expense"]);
 let latest:{event:BudgetHistoryEvent;change:BudgetChange}|undefined;
 let baseline:number|undefined;
 for(const event of events){
  const change=event.changes.find(item=>item.rowId&&row.id?item.rowId===row.id:item.after?.name===row.name&&(!item.before||item.before.name===row.name));
  if(!change?.after)continue;
  if(change.before&&change.before[field]===change.after[field])continue;
  if(!latest){
   // Never reuse an older event that happens to end at the same balance.
   if(change.after[field]!==row[field])return undefined;
   if(!financial.has(event.activity.kind)){
    return change.before?{event,change,delta:Math.round((change.after[field]-change.before[field])*100)/100}:undefined;
   }
   latest={event,change};
  }
  if(!financial.has(event.activity.kind)){
   baseline=change.after[field];break;
  }
  if(change.before)baseline=change.before[field];
 }
 return latest&&baseline!==undefined?{...latest,delta:Math.round((row[field]-baseline)*100)/100}:undefined;
}
