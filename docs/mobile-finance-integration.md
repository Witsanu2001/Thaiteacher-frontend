# Mobile Finance Pro integration

Implemented for the budget overview route `/finance/school-finance` at widths <=767px. At 768px and above the original Header, Sidebar, overview cards and table remain active. Other finance routes retain their content layouts and share the same mobile bottom navigation.

## Data and saving

- Parent `SchoolFinancePage` owns the loaded reports, saved totals, fiscal year, date and all persistence. The mobile draft hook is called by this parent and survives layout switches.
- The live page imports `ThaiTeacherMobileDashboard`, never the supplied `Uipage` demo.
- All actual report rows are mapped, including group headings. Totals use the original reducer, excluding group rows.
- The mobile save action saves ALL drafted rows of the selected date through the existing `saveBudgetReports` function. It retains the full report body, X-Data-Version, expectedVersion and existing server conflict handling. No new endpoint was introduced.
- Pending drafts block day/year/form switches; resizing preserves them. Route departures and reloads are guarded. Discarding requires confirmation. Failed saves retain drafts; a changed base report prevents overwriting refreshed data.
- Existing date creation/carry-forward, year creation, template editing, Preview, notifications, AI, history and route handlers are reused. History supports the existing cursor pagination.
- The additional menu includes permitted route entries, existing notification preferences, PDF manual, onboarding, legal documents and logout. AI is exposed only when allowed.
- Logo comes from existing BrandLogo; font is inherited. The Finance Pro stylesheet uses existing color variables with fallbacks, light/dark and safe-area padding.

## Files changed or added for this task

Production integration:
1. `src/modules/schoolFinance/SchoolFinancePage.tsx`
2. `src/modules/schoolFinance/const/useMobileBudgetDrafts.ts` (new)
3. `src/shared/MenuSidebar.tsx` (sidebar marker and shared preferences/logout events; existing appearance retained)
4. `src/modules/MobileDashboard/ThaiTeacherMobileDashboard.tsx`
5. `src/modules/MobileDashboard/ThaiTeacherMobileDashboard.css`
6. `src/modules/MobileDashboard/types.ts`
7. `src/modules/MobileDashboard/useMobileViewport.ts` (new)
8. `src/modules/MobileDashboard/financeDraft.ts` (new, helpers split for Fast Refresh)
9. `src/modules/MobileDashboard/format.ts` (new, helpers split for Fast Refresh)
10. `src/modules/MobileDashboard/components/FinanceCard.tsx`
11. `src/modules/MobileDashboard/components/BalanceHero.tsx`
12. `src/modules/MobileDashboard/components/BottomSheet.tsx`
13. `src/modules/MobileDashboard/Uipage.tsx` (demo helper import updated only)

Verification and documentation:
14. `scripts/fixtures/mobile-finance.html` (new)
15. `scripts/fixtures/mobile-finance.tsx` (new)
16. `scripts/verify-mobile-finance.mjs` (new)
17. `docs/mobile-finance-integration.md` (new)

Generated evidence: `artifacts/mobile-finance/` contains light/dark screenshots and the full ESLint JSON report. Existing uncommitted work outside this task was preserved.

## Verification

- TypeScript and `npm run build`: PASS.
- `node scripts/verify-mobile-finance.mjs`: PASS at 320,375,390,430,768,1440px in Chromium. Checks no horizontal page overflow, one mobile header, hidden old sidebar, saved totals, date/year guards, route guard, draft preservation across resize, network-failure recovery, multi-row batch saving, expectedVersion, existing Preview, history, dark bottom sheet position, and actual route navigation.
- `node scripts/verify-inline-history.mjs`: PASS; original desktop inline amount deltas and history still render.
- `node scripts/verify-report-dates.mjs`: PASS; original date management, versioned deletion, cancel and linked-data handling.
- ESLint for the task's production/test files: 0 errors. Two existing exhaustive-deps warnings remain in `SchoolFinancePage`.
- Whole repository ESLint: 37 errors,6 warnings remain outside this task's new code; detailed paths/messages are in `artifacts/mobile-finance/eslint-all.json`. These include old fixture Fast Refresh restrictions, existing hooks warnings/errors and other existing modules. No unrelated business logic was changed to suppress these.

## Issues found and resolved

- Incoming component exposed per-row saves; adapted to parent-owned full-report batch saving.
- Incoming amount validation allowed negatives; aligned with the existing nonnegative server constraint, two decimals and maximum 1e12. Notes are capped at the existing 2000-character limit.
- Existing global modal rules forced dialogs to the top; scoped overrides keep the new sheets at the bottom with dark theme and safe area.
- Original default Header/Sidebar would duplicate the mobile shell; hidden only on the mobile overview. Tablet/desktop appearance retained.
- Imported component helper exports violated Fast Refresh lint; split into helper modules.
- Old fiscal-year changes could leave pending drafts behind; guarded switches and added desktop recovery controls for drafts created on mobile.

## Remaining limits

- Build retains pre-existing large-chunk and third-party docx-editor top-level-await warnings. No additional library was installed.
- Browser checks use isolated mocked API fixtures and Chromium viewport emulation; no production financial record was changed, and real iOS/Android hardware was not tested.
- No backend change or deployment was performed for this task.

## Shared navigation follow-up

The bottom navigation now belongs to `SchoolFinancePage`, outside the overview Outlet. It remains visible across all `/finance/*` child pages on mobile. The overview presentation suppresses its local navigation so there is exactly one bar. Primary order: overview, income/expense, projects, more. The money register remains available from More. More is highlighted for secondary finance pages; the existing header menu button opens the same bottom sheet. Content bottom padding keeps controls above the navigation; tablet/desktop have no bottom bar. Responsive tests now navigate overview -> income/expense -> projects -> money register -> overview and verify the bar persists without duplication.
