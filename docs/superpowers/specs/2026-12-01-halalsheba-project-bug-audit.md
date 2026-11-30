# Halal Sheba project bug audit and repair

## Intent

Find and fix reproducible user-facing and data-integrity bugs across the Halal Sheba storefront, admin, Laravel API, and order/checkout flows. The reported example is the mobile admin overview header, where title, date controls, and sign-out occupy an unclear, crowded layout.

## Goals

- Repair the admin's compact mobile header and any other reproducible responsive layout defects found during review.
- Review admin authentication, authorization, API behavior, and persistence for concrete functional or security defects.
- Review storefront route, catalog, product and cart interactions for reproducible defects.
- Review checkout, order creation/tracking, and inventory updates for data-integrity and user-flow defects.
- Add focused regression coverage for confirmed defects and run existing project checks.

## Non-goals

- Promise to discover every latent defect; report the inspected surface and any remaining gaps.
- Redesign product behavior or add features unrelated to a confirmed defect.
- Change production credentials, external integrations, or deployment state.

## Constraints

- Preserve the existing Next.js 15/React 19 and Laravel application architecture.
- Keep current local development services available while inspecting and verifying.
- Do not store credentials in tests or commit temporary local secrets.
- Make targeted fixes tied to reproduced failures.

## Approaches considered

1. Patch only the screenshot's topbar CSS. Fast, but leaves the requested project-wide audit incomplete.
2. Audit and fix the whole project in one undivided pass. Broad, but weakly isolated and harder to verify safely.
3. Audit and repair four bounded surfaces in sequence: mobile admin UI; admin/API/auth/data; storefront/catalog; checkout/orders. Recommended and selected because each area has its own regression checks and the defects can be reviewed independently.

## Design decisions

- For mobile admin, use a compact two-row header with navigation/context on one row and account actions on the next; retain existing desktop layout.
- For every additional issue, first identify a reproducible behavior and root cause, then add a narrow regression check and the smallest correction.
- Prefer existing Playwright, Node test, and PHPUnit infrastructure; do not add dependencies unless a confirmed issue requires them.
- Report discovered bugs, fixes, verification commands/results, and explicitly unverified areas.

## Work areas

1. Admin mobile shell, overview date controls, and viewport overflow.
2. Admin login/session, role gates, API errors, and CRUD/data consistency.
3. Storefront route rendering, catalog loading, product/cart interactions, and responsive behavior.
4. Checkout validation, order creation/tracking, inventory reservation, and payment/status behavior.
