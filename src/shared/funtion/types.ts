import type {ExpenseType} from "../const/expenseTypes";
export type BudgetActor = {uid:string;name:string;email:string};
export type TransactionAttribution = {createdBy?:BudgetActor;createdAt?:string;updatedBy?:BudgetActor;updatedAt?:string};
export type BudgetActivity = {at:string;actor:BudgetActor;kind:string;sourceId?:string};
export type BalanceRow={id?:string;name:string;cash:number;bank:number;government:number;note?:string;level?:number;group?:boolean;lastActivity?:BudgetActivity};
export type DailyReport={structureOnly?:boolean;date:string;rows:BalanceRow[]};
export type FinanceSchool={name:string;reports:DailyReport[]};
export type EvidenceAttachment={name:string;data:string};
export type CashbookEntry=TransactionAttribution & {expenseType?:ExpenseType;id:string;date:string;kind:'income'|'expense';category:string;account:'cash'|'bank'|'government';documentNo:string;description:string;amount:number;party:string;note:string;attachment?:EvidenceAttachment};
