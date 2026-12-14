# ProjectFinanceCard 03 Accent Balance integration

Mobile project list (<=767px) now renders the supplied `ProjectFinanceCard/ProjectFinanceCard.tsx`. Its accent line, compact metadata, animated progress, native whole-card button and financial display are retained. No footer/button was added inside the card.

Parent maps the existing SchoolProject fields: name, department, owner, activities.length. Budget is the original projectBudget(project), spent is the original spent(project.id), and remaining is explicitly passed as the original budget minus spent expression. Amounts remain baht; there is no new accounting formula, endpoint or service. The same setSelectedId(project.id) handler opens details. Supplied Uipage/demo data and styles are never imported by the live page. Desktop/tablet >=768px retains the original list markup. Theme and font inherit from the application; the supplied CSS color-variable fallbacks remain intact. No library was added.

## Files changed/added for this task

- `src/modules/projects/ProjectWorkspacePage.tsx`: responsive component selection, actual data/ID mapping; retain caught error as `cause` for the existing free-department error, without changing behavior/message.
- `src/modules/ProjectFinanceCard/ProjectFinanceCard.css`: mobile list gap/min-width wrapper only. Existing card design and progress styles retained.
- `scripts/verify-project-finance-card.mjs`: isolated mocked API browser regression, using the existing project-expense-types fixture.
- `docs/project-finance-card-integration.md`: this report.
- Generated verification images: `artifacts/project-finance-card/`.

The remaining provided ProjectFinanceCard source files were inspected and used unchanged. Existing work outside these files was preserved.

## Validation

- TypeScript and production build: PASS.
- Targeted ESLint: 0 errors,1 pre-existing exhaustive-deps warning for setSourceParams in ProjectWorkspacePage.
- Browser checks: PASS for 320,375,390,430px in both light/dark, including long titles/metadata, budget 1e12, actual remaining balance, no horizontal overflow, zero budget, overspending, a progress bar visually clamped at 100% without changing financial values, blue accent width, no nested buttons, click/Enter/Space opening the correct project ID, and reduced-motion support.
- 768px: original list retained, new cards not rendered.
- Existing verify-project-expense-types regression: PASS at desktop/mobile, including activity selection, isolated expenses, collapse, and editing/saving all three expense types.
- Tests use mocked data in test routes only; no live financial record was changed.

Existing build warnings about large chunks and third-party docx-editor top-level-await remain. Responsive tests use Chromium emulation, not physical iOS/Android hardware.

Not deployed by this task.
