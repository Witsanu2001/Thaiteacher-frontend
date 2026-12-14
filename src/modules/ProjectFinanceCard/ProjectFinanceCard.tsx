import type { CSSProperties } from 'react';
import ChevronIcon from './ChevronIcon';
import './ProjectFinanceCard.css';

export interface ProjectFinanceCardProps {
  title: string;
  department?: string;
  responsible?: string;
  activityCount: number;
  budget: number;
  spent: number;
  /** Optional authoritative balance from the existing finance controller. */
  remaining?: number;
  color?: string;
  animated?: boolean;
  theme?: 'light' | 'dark';
  disabled?: boolean;
  className?: string;
  onClick: () => void;
}
const format = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (value: number) => Number.isFinite(value) ? format.format(value) : '—';
export default function ProjectFinanceCard({ title, department, responsible, activityCount, budget, spent, remaining = budget - spent, color = '#3b82f6', animated = true, theme, disabled = false, className = '', onClick }: ProjectFinanceCardProps) {
  const ratio = Number.isFinite(budget) && Number.isFinite(spent) && budget > 0 ? spent / budget * 100 : null;
  const percent = ratio !== null && Number.isFinite(ratio) ? ratio : null;
  const fill = percent === null ? 0 : Math.max(0, Math.min(100, percent));
  const over = Number.isFinite(remaining) && remaining < 0;
  const progressColor = over || (percent !== null && percent >= 90) ? '#ef4444' : percent !== null && percent >= 75 ? '#d97706' : color;
  const meta = [department, responsible, `${activityCount} กิจกรรม`].filter(Boolean).join(' · ');
  return (
    <button type="button" className={`tt-project-card ${className}`} data-theme={theme} data-animated={animated} disabled={disabled} onClick={onClick} style={{ '--tt-pc-accent': color, '--tt-pc-progress': progressColor, '--tt-pc-fill': `${fill}%` } as CSSProperties}>
      <span className="tt-pc-head">
        <span className="tt-pc-heading"><span className="tt-pc-title">{title}</span><span className="tt-pc-meta">{meta}</span></span>
        <ChevronIcon />
      </span>
      <span className="tt-pc-budget"><span>วงเงินโครงการ</span><strong>฿ {money(budget)}</strong></span>
      <span className="tt-pc-track" aria-hidden="true"><span className="tt-pc-fill" /></span>
      <span className="tt-pc-sr">{percent === null ? 'ไม่สามารถคำนวณสัดส่วนการใช้งบประมาณ' : `ใช้งบประมาณ ${percent.toFixed(2)} เปอร์เซ็นต์`}</span>
      <span className="tt-pc-bottom"><span>ใช้แล้ว <b>{money(spent)}</b></span><span className={over ? 'tt-pc-over' : 'tt-pc-remaining'}>{over ? 'เกินงบ' : 'เหลือ'} <b>{money(over ? -remaining : remaining)}</b></span></span>
    </button>
  );
}
