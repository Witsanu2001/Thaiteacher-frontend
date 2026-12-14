import type {FinanceDraft,FinanceRow} from './types';
export const toDraft = (row:FinanceRow):FinanceDraft => ({cash:row.cash.toFixed(2),bank:row.bank.toFixed(2),government:row.government.toFixed(2),note:row.note??''});
export const validDraft = (d:FinanceDraft) => (['cash','bank','government'] as const).every(k=>/^\d+(\.\d{1,2})?$/.test(d[k].trim()) && Number.isFinite(Number(d[k])) && Number(d[k])<=1e12 && Number.isSafeInteger(Math.round(Number(d[k])*100)));
