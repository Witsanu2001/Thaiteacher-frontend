# ThaiTeacher Compact Mobile ProjectCard 03 — Accent Balance

React + TypeScript + plain CSS + inline SVG. No additional packages.
Copy the ProjectFinanceCard folder into your existing project (e.g. src/shared/components/).

```tsx
import ProjectFinanceCard from '@shared/components/ProjectFinanceCard';
<ProjectFinanceCard title="โครงการจัดซื้อวัสดุครุภัณฑ์สำนักงาน" department="ฝ่ายงบประมาณ" responsible="ครูนันทิชา" activityCount={2} budget={30000} spent={2034} remaining={27966} onClick={() => handleViewProject(project.id)} />
```

Amounts are numbers in baht, not satang or formatted strings. Supply authoritative remaining from parent if available; otherwise the card uses budget minus spent for display only. Progress is clamped visually to 0–100%; actual amounts are never clamped. For nonpositive/invalid budgets the ratio is unavailable and the track is empty. Overspending is shown explicitly. The 75% and 90% thresholds are visual conventions only, not accounting rules.

Theme follows inherited variables.css (--color-popup, --color-text, --color-text-secondary, --color-border) and data-theme/dark class, or theme prop for semantic accent colors. The inherited CSS variables must match the selected theme. No forced fixed height: long titles and large amounts wrap. Width fills the parent; mobile target roughly 110–140 px depending on content. All of the card is a native button; do not nest interactive controls inside it. onClick is immediate and parent owns routing and authorization.

Demo: import Uipage from './ProjectFinanceCard/Uipage' and render <Uipage /> in a test route. Demo data only. No API calls. animated=false disables animations; reduced motion is supported.
