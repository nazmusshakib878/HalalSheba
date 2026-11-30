# Variant-Specific Free Delivery Implementation Plan

> **For agentic workers:** Execute this plan inline in the current workspace.

**Goal:** Allow admins to enable free delivery per product variant and show/apply that benefit through order creation.

**Architecture:** Add a boolean column to variants, expose and edit it in the product API/editor, calculate delivery from resolved order variants in `OrderService`, and carry the flag through catalog/cart/checkout UI for clear customer messaging.

**Tech Stack:** Laravel, SQLite/MySQL migrations, Next.js, React, TypeScript.

**Spec:** `docs/superpowers/specs/2026-12-01-variant-free-delivery.md`

## Global Constraints

- Free delivery applies when any cart line contains a flagged variant.
- Server quote and order placement must agree.
- Existing threshold and coupon free-delivery rules remain intact.
- Admin variant controls and customer labels must work at mobile widths.

## Review Focus

- Unmarked variants continue to receive the configured district fee.
- Marked variants receive zero delivery in Dhaka and outside Dhaka.
- Orders with both marked and unmarked products still receive zero delivery.
- Combo components use the same eligibility rule.
- Existing cart entries receive current catalog eligibility after hydration.

### Task 1: Persist and price variant free delivery

**Files:**
- Create: `backend/database/migrations/2026_12_01_000001_add_free_delivery_to_variants.php`
- Modify: `backend/app/Http/Controllers/ProductController.php`
- Modify: `backend/app/Http/Controllers/CatalogController.php`
- Modify: `backend/app/Http/Controllers/ComboOfferController.php`
- Modify: `backend/app/Services/OrderService.php`
- Test: `backend/tests/Feature/CommerceTest.php`

- [x] Add tests for per-variant persistence/catalog exposure and quote/order shipping behavior.
- [x] Add default-off variant column and request validation.
- [x] Calculate zero delivery when any resolved order variant is marked.
- [x] Run focused Laravel feature tests.

### Task 2: Configure and explain the promotion

**Files:**
- Modify: `frontend/src/components/admin/Products.tsx`
- Modify: `frontend/src/data/catalog.ts`
- Modify: `frontend/src/context/StoreContext.tsx`
- Modify: `frontend/src/components/ProductCard.tsx`
- Modify: `frontend/src/components/CartDrawer.tsx`
- Modify: `frontend/src/app/(store)/products/[slug]/page.tsx`
- Modify: `frontend/src/app/(store)/checkout/page.tsx`

- [x] Add a responsive per-variant checkbox and default value in the admin editor.
- [x] Carry free-delivery data through variant selection, cart hydration, and combo components.
- [x] Show the benefit on eligible product cards, selected product details, cart, and checkout.
- [x] Run frontend typecheck/build and review mobile layout rules.

## Verification

- `php artisan test`: 29 tests passed (158 assertions).
- `npm run typecheck`: passed.
- `npm run build`: passed.
- Local SQLite migration `2026_12_01_000001_add_free_delivery_to_variants`: applied.
- Playwright at 375px verified storefront, product, cart, checkout, and admin login without horizontal overflow; the eligible product's benefit appeared through checkout.
- Enabled free delivery for the local `chak-shoho-modhu` 1 kg variant.
