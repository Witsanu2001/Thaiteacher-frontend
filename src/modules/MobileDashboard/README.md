# ThaiTeacher Mobile Dashboard — 03 Finance Pro

React 18+ / TypeScript / CSS / inline SVG. No additional dependencies. Copy this folder into your project, e.g. `src/modules/dashboard/components/ThaiTeacherMobileDashboard`.

## Try the UI

```tsx
import Demo from './ThaiTeacherMobileDashboard/Uipage';
export default function Uipage() { return <Demo />; }
```

Demo stores data in memory only. Date/year selection uses the same illustrative dataset; menu, history, preview and settings callbacks report the requested action rather than navigating or opening real reports. The three rows represent the visible excerpt of the screenshot; the remaining balance is not itemized. Never use the demo balance calculations for production.

## Integration

```tsx
import ResponsiveDashboard from './ThaiTeacherMobileDashboard/ResponsiveDashboard';
import type { MobileDashboardProps } from './ThaiTeacherMobileDashboard';
// Build mobileProps from the existing controller, selectors and handlers.
// const mobileProps: MobileDashboardProps = ...;
// return <ResponsiveDashboard desktop={<ExistingDesktopView />} mobile={mobileProps} />;
```

The wrapper switches at 767px. Keep the shared controller **above** both layouts so changing viewport does not discard drafts or duplicate requests. Mount the mobile layout outside the desktop header/sidebar shell, otherwise there will be two headers/navigation systems. If your router/layout already handles breakpoints, import the dashboard directly instead. The mobile view uses sticky header/navigation in the document scroll container; adjust the host overflow/min-height if the app uses its own scroll container.

### Parent contract

- `schoolName`, `fiscalYear`, `fiscalYears`, `date` (ISO YYYY-MM-DD), `balance` (THB numbers), `rows`, `drafts`, `activeNav`, `navItems`, `primaryNavIds` (up to 3): controlled values.
- `onDraftChange(id,draft)` updates a parent-owned draft; retain it when collapsing cards. Draft amounts are decimal strings. Map to the original backend format using the existing validation and monetary precision rules. `onSaveRow(id)` calls the existing save handler; update authoritative balances/rows after real success and clear only the successfully saved draft. If your original system saves all rows at once, adapt the button to existing batch-save semantics rather than inventing a per-row endpoint.
- `loading`, `savingId`, `error`: reflect real state. Parent must guard duplicate requests, permission checks, invalid amounts, navigation/date changes with unsaved drafts, and stale responses.
- `onYearChange`, `onDateChange`, `onManageDates`, `onEditForm`, `onAutoDateSettings`, `onPreview`, `onHistory`, `onNavigate`, `onNotifications`, optional `onAI`, `onThemeToggle`: forward to existing actions; no API or route is invented here.
- `logo`: supply the original ThaiTeacher logo as ReactNode; fallback is text wordmark, not original logo.
- `theme`: pass the existing active `light`/`dark` setting. Light mode uses CSS variables with fallbacks; dark mode uses explicit fallback palette. Map `--color-background`, `--color-popup`, `--color-text`, `--color-text-secondary`, `--color-border` to actual project tokens as appropriate.
- The eye control only masks on-screen amounts; it is not access control and does not hide data from developer tools or report exports.

## Codex integration prompt

See CODEX.md. The original Desktop source and API contracts were not supplied, so no production files have been modified. Validate in the real project before deployment.
