# Halal Sheba Project Bug Audit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Find and fix reproducible defects across admin/mobile, API/data, storefront/catalog, and checkout/orders.

**Architecture:** Keep the existing Next.js frontend and Laravel backend. Work through four bounded surfaces, recording each root cause and adding a regression check before its smallest code fix.

**Tech Stack:** Next.js 15, React 19, TypeScript, Playwright, Node tests, Laravel, PHPUnit, SQLite.

**Spec:** `docs/superpowers/specs/2026-12-01-halalsheba-project-bug-audit.md`

## Global Constraints

- Preserve existing app architecture and avoid unrelated feature work.
- Keep local services available during inspection.
- Do not store credentials in tests or change deployment state.
- Test every confirmed bug with a focused regression check.

## Review Focus

- Narrow mobile viewport header/actions overlap — Playwright admin viewport test.
- Unauthenticated or wrong-role admin session access — PHPUnit auth/authorization feature tests.
- Empty, unavailable, or malformed catalog responses — Node/Playwright storefront checks where behavior is reproducible.
- Invalid checkout fields, duplicate submissions, or unavailable stock — PHPUnit order/inventory tests and checkout Playwright flow.
- API/network errors shown as success or silently losing data — focused tests at the failing component boundary.

### Task 1: Admin mobile shell and overview

**Files:** `frontend/src/components/admin/AdminShell.tsx`, `frontend/src/app/admin/admin.css`, `frontend/src/components/admin/Dashboard.tsx`, `frontend/tests/admin.spec.ts`.

- [x] Reproduce the reported mobile header overlap at 390px and 375px and capture the failing layout assertion.
- [x] Inspect dashboard date controls and viewport overflow at those sizes.
- [x] Implement a compact two-row mobile header while retaining desktop behavior.
- [x] Run the focused Playwright admin responsive check.

### Task 2: Admin/API/auth/data audit

**Files:** Confirmed admin components, `backend/app/Http/Controllers/*`, `backend/app/Http/Middleware/*`, `backend/app/Services/*`, and corresponding `backend/tests/Feature/*`.

- [x] Run existing PHP feature tests and inspect their failures before editing.
- [x] Trace auth/session hydration and API route behavior end-to-end.
- [x] Add regression coverage for the confirmed hydration defect and implement its targeted fix.
- [x] Run PHPUnit and the admin Playwright flow.

### Task 3: Storefront/catalog audit

**Files:** Confirmed pages/components in `frontend/src/app/(store)/*`, `frontend/src/components/*`, `frontend/src/context/*`, `frontend/src/lib/*`, and matching tests under `frontend/tests/*`.

- [x] Run existing Node tests and storefront Playwright smoke coverage.
- [x] Review route, catalog, cart, and responsive checks; no further reproducible defect surfaced in this pass.
- [x] Add focused regression coverage for the confirmed Dhaka date defect and fix it.
- [x] Run Node suite, production build/typecheck, and storefront checks.

### Task 4: Checkout/orders/inventory audit

**Files:** `frontend/src/app/(store)/checkout/page.tsx`, tracking routes, `backend/app/Http/Controllers/OrderController.php`, order/inventory services, and corresponding feature tests.

- [x] Run order/inventory feature tests and checkout smoke flow.
- [x] Review validation, duplicate submit, payment/status, stock reservation, and tracking coverage; no further reproducible defect surfaced in this pass.
- [x] Correct the inventory receiving-date default as part of the confirmed timezone defect.
- [x] Run PHPUnit suite and checkout Playwright flow.

### Task 5: Whole-project verification and findings report

- [x] Run frontend typecheck, production build, Node tests, backend PHPUnit suite, and production Playwright flows.
- [x] Resolve discovered test issues and confirm no regressions in the final production Playwright run.
- [x] Compare each work area against the spec and report the audited surfaces and remaining limits.
