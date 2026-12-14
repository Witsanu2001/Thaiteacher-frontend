export interface FinanceFormItem { id: string; name: string; level: 0|1|2; isGroup: boolean }
export interface FinanceFormBuilderProps {
 open: boolean; schoolName: string; items: readonly FinanceFormItem[];
 loading?: boolean; theme?: 'light'|'dark'; error?: string;
 createId: () => string;
 onSave: (items: FinanceFormItem[]) => Promise<void>|void;
 onImportExcel: (file: File) => Promise<FinanceFormItem[] | {sheets:{name:string;items:FinanceFormItem[]}[]}>;
 onClose: () => void;
 canChange?: (before: readonly FinanceFormItem[], after: readonly FinanceFormItem[]) => string|undefined;
}
