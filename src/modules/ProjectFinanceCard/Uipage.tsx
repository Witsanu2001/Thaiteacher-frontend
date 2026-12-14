import { useState } from 'react';
import ProjectFinanceCard from './ProjectFinanceCard';
import './Uipage.css';
export default function Uipage() {
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [spent, setSpent] = useState(2034);
  const [animated, setAnimated] = useState(true);
  const [message, setMessage] = useState('ทดลองกดการ์ดเพื่อเปิดรายละเอียด');
  return <main className="tt-pc-demo" data-theme={theme}>
    <header><strong>Accent Balance · 03</strong><button type="button" onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}>Light / Dark</button></header>
    <label>ยอดใช้จ่ายจำลอง: {spent.toLocaleString('en-US')} บาท<input type="range" min={0} max={35000} step={1} value={spent} onChange={e => setSpent(Number(e.currentTarget.value))} /></label>
    <label><input type="checkbox" checked={animated} onChange={e => setAnimated(e.currentTarget.checked)} /> Animation</label>
    <ProjectFinanceCard title="โครงการจัดซื้อวัสดุครุภัณฑ์สำนักงาน" department="ฝ่ายงบประมาณ" responsible="ครูนันทิชา" activityCount={2} budget={30000} spent={spent} animated={animated} theme={theme} onClick={() => setMessage('onClick() · เปิดรายละเอียดโครงการ (Demo)')} />
    <ProjectFinanceCard title="โครงการพัฒนาสื่อการเรียนรู้" department="ฝ่ายวิชาการ" activityCount={4} budget={15000} spent={12000} animated={animated} theme={theme} onClick={() => setMessage('onClick() · เปิดโครงการพัฒนาสื่อการเรียนรู้ (Demo)')} />
    <p aria-live="polite">{message}</p>
  </main>;
}
