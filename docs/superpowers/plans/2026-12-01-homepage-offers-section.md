# Homepage Offers Section Implementation Plan

> **For agentic workers:** Execute this plan inline in the current workspace.

**Goal:** Add one homepage section containing discounted product cards and eligible combo offer cards without changing the header.

**Architecture:** Add a client component that reads combo offers from `CatalogContext`, receives the existing product list, filters both to eligible offers, and renders their existing cart actions. Insert that component after Top Selling in the homepage.

**Tech Stack:** Next.js App Router, React, TypeScript, existing catalog and cart components.

**Spec:** `docs/superpowers/specs/2026-12-01-homepage-offers-section.md`

## Global Constraints

- Header options and layout stay unchanged.
- Existing home sections and the featured combo showcase stay unchanged.
- The new section hides when no eligible offer exists.

## Review Focus

- Products without a discount must not appear.
- Inactive, unavailable, or invalid combo offers must not appear.
- All eligible combos, including the featured combo, must appear in this section.
- Cart buttons must use the existing product and combo cart actions.
- No header or existing section configuration should change.

### Task 1: Add the homepage offer section

**Files:**
- Create: `frontend/src/components/OfferZoneSection.tsx`
- Modify: `frontend/src/app/(store)/page.tsx`

**Interfaces:**
- Consumes: `Product[]`, `useCatalog`, `useStore`, `ProductCard`, and `getHeaderComboOffers`.
- Produces: `OfferZoneSection({ products }: { products: Product[] })`.

- [x] Filter product cards to items with `regularPrice > price` or `badgeLeft === 'Offered Items'`.
- [x] Filter combo cards with the existing active, in-stock, minimum-two-item helper.
- [x] Render both groups in one `section` with separate headings and existing add-to-cart actions.
- [x] Return `null` when both groups are empty.
- [x] Insert the new section after Top Selling without changing header or existing sections.
- [x] Review the final diff for unintended changes outside the two implementation files.

## Verification

- `npm run typecheck` — passed.
- `node --test tests/combo-promotion.test.mjs` — 4 passed.
- Homepage request to `http://localhost:3000` — HTTP 200 and the new section heading was present.
- `git diff --check` — passed; Git reported only existing LF/CRLF normalization warnings.
