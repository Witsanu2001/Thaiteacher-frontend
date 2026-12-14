# FinanceFormBuilder integration

Uses the supplied 05 V3 editor, native dialog (maximum 1200px), existing font/CSS variables and existing budget-reports/app-state APIs. Production imports exclude Uipage demo data. The previous template editor UI was removed; the daily balance editor remains.

Frontend files changed/added:
- src/shared/components/FinanceFormBuilder/FinanceFormBuilder.tsx — existing editor, sheet selection and import handling.
- src/shared/components/FinanceFormBuilder/types.ts — multiple-sheet parser result.
- src/shared/components/FinanceFormBuilder/structure.ts — row/name limits alongside depth/parent/ID checks.
- src/modules/schoolFinance/SchoolFinancePage.tsx — parent save/import/permissions handlers; selected report merge; await server template persistence; close after success only.
- src/modules/schoolFinance/const/financeFormAdapter.ts — ID-only metadata merge and unambiguous Excel mapping.
- src/modules/schoolFinance/const/reportTemplate.ts — retain IDs in zero-balance templates.
- src/modules/schoolFinance/const/inlineBudgetHistory.ts — match new history by row ID with legacy fallback.
- src/shared/funtion/types.ts — optional persistent row ID and structure-only write intent.
- src/config/services/budget-reports.service.ts — send row IDs and structure-only intent on existing endpoint.
- src/config/services/budget-history.service.ts — row ID history type.
- scripts/fixtures/mobile-finance.tsx — initialize existing app-state service for integration fixture.
- scripts/verify-finance-form-builder.mjs — UI and adapter regression checks.
- docs/finance-form-builder-integration.md — this record.

Backend files changed/added under C:/thaiteacher/Thaiteacher-backend/services/school-service:
- internal/finance/budget_reports.go — ID schema and duplicate/length validation.
- internal/finance/budget_reports_repository.go — legacy IDs, structure checks inside existing optimistic transaction.
- internal/finance/budget_structure.go — ID migration; levels 0/1/2; group parent checks; reject monetary/note changes in structure-only requests and removal/conversion of funded entries.
- internal/finance/budget_history.go — compare by ID, retain last money actor for metadata edits, resolve legacy history after reorder.
- internal/finance/budget_structure_test.go — preservation, funded deletion, depth, parents and duplicate IDs.

Identity migration: missing legacy IDs are represented as legacy-{originalIndex} within each report and persist on the next write. New entries use parent-generated UUIDs. Renaming never changes IDs. Excel imports contain metadata only; unique exact names reuse existing IDs, duplicate names never reuse an arbitrary match. The final merge keeps local amounts, notes and attribution; new imported entries start at zero.

Validation completed:
- Chromium at 320, 390, 768, 1200 and 1920px, light/dark, no horizontal overflow, width at most 1200px.
- Subtree movement, invalid depths, ID-preserving rename, undo, Excel amounts/notes isolation, cancellation without writes, failed save/retry, selected report and template save through existing authenticated APIs.
- TypeScript and production build passed. Target ESLint has no errors; two pre-existing SchoolFinancePage dependency warnings remain. Existing bundle-size and third-party docx transform warnings remain.
- school-service: go test ./... passed, including new structure tests.

No deployment performed. Release school-service with ID/history support before the frontend integration; the old backend does not persist the new row IDs. Tests use isolated API fixtures and Go tests; no production data was modified. Physical device and live Firestore integration were not tested.


Mobile WebKit follow-up: reproduced collapsed content with the original auto-height flex dialog. Added explicit viewport-based dialog height, non-shrinking header/footer, and a zero-basis flex scroll body. The open dialog now subscribes to the existing visualViewport helper. Tested both WebKit and Chromium with 19 rows, touch/mobile mode, height changes 844 → 500 → 844, last-row reachability and visible footer; complete builder suite also passed on WebKit. Screenshots: artifacts/finance-builder/webkit-mobile.png and chromium-mobile.png. Additional test: scripts/verify-finance-builder-mobile-viewport.mjs. TypeScript, targeted ESLint and production build passed. No physical iPhone was connected for automated testing.
