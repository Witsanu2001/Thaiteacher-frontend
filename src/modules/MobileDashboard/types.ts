import type { ReactNode } from 'react';
export type MoneyField = 'cash' | 'bank' | 'government';
export type FinanceRow = { id: string; name: string; headingOnly?: boolean; group?: string; cash: number; bank: number; government: number; note?: string; editable?: boolean };
export type FinanceDraft = Record<MoneyField, string> & { note: string };
export type NavItem = { id: string; label: string; shortLabel?: string; icon?: ReactNode };
export interface MobileDashboardProps {
 schoolName: string; fiscalYear: string; fiscalYears: readonly string[]; date: string;
 balance: { total: number; cash: number; bank: number; government: number }; rows: readonly FinanceRow[];
 drafts: Readonly<Record<string, FinanceDraft | undefined>>;
 draftCount?: number; onDiscard?:()=>void; movementCount?: number; loading?: boolean; savingId?: string; error?: string; notificationCount?: number;
 hideNavigation?:boolean; onOpenMenu?:()=>void; headerActions?: ReactNode; notificationControl?: ReactNode; saveLabel?: string; logo?: ReactNode; theme?: 'light' | 'dark'; activeNav: string; navItems: readonly NavItem[]; primaryNavIds: readonly string[];
 onYearChange: (year: string) => void; onDateChange: (date: string) => void;
 onEditAmount?: (id: string, field: MoneyField | "note") => void;
 onDraftChange: (id: string, draft: FinanceDraft) => void; onSaveRow: (id: string) => void; onHistory: (id: string) => void;
 automaticDays?: boolean; onAddDay?: () => void; onManageDates: () => void; onEditForm: () => void; onAutoDateSettings: () => void; onPreview: () => void;
 onNavigate: (id: string) => void; onNotifications: () => void; onThemeToggle?: () => void; onAI?: () => void;
}
