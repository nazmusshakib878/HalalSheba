# Featured Combo Advertisement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make new combo offers visible by default, let admins upload an offer image, and promote one featured bundle immediately below the storefront header.

**Architecture:** Add combo image and featured metadata to the existing offer tables/API. Reuse the authenticated admin image upload endpoint, expose metadata in public catalog responses, and render one featured banner above the existing hero while excluding it from the lower bundle list. Read the live catalog context so admin changes refresh across open storefront tabs.

**Tech Stack:** Laravel 12, SQLite/PostgreSQL schema builder, Next.js 15, React/TypeScript, Node tests.

**Spec:** `docs/superpowers/specs/2026-11-30-admin-managed-combo-offers.md`

## Global Constraints

- Do not place real orders or deploy/push this change.
- Keep regular combo pricing, cart, checkout, and stock reservation behavior intact.
- Uploaded campaign images use the existing authenticated admin image upload API.

## Review Focus

- A newly created offer defaults active and featured so it appears without needing a hidden checkbox.
- Inactive or unavailable offers never appear in the advertisement.
- Uploaded images override component-photo fallback and remain visible through the public catalog API.
- The featured offer appears once above the hero and is not duplicated below.
- Catalog refresh after admin save updates a storefront tab that is already open.

### Task 1: Store and return offer campaign metadata

**Files:**
- Create: `backend/database/migrations/2026_11_30_000002_add_combo_promotion_fields.php`
- Modify: `backend/app/Http/Controllers/ComboOfferController.php`
- Test: `backend/tests/Feature/ComboOfferTest.php`

- [x] Add failing API tests for image/featured serialization and active/featured defaults.
- [x] Run the tests and confirm they fail because combo promotion fields/defaults are missing.
- [x] Add nullable `image` and boolean `featured` fields; validate/save fields; default new offers active and featured; return both in admin/public responses.
- [x] Run `php artisan test` and confirm existing combo/order tests remain green.

### Task 2: Admin image upload, preview, and safe publish defaults

**Files:**
- Modify: `frontend/src/components/admin/ComboOffers.tsx`
- Modify: `frontend/src/app/admin/admin.css`

- [x] Add a failing UI/helper test that pins the default published/featured state and uploaded image payload.
- [x] Run it and confirm the current admin form does not meet the expected default/payload.
- [x] Reuse `admin/images` upload, preview the selected image, provide a remove-image action, and save image URL plus active/featured controls.
- [x] Run the focused frontend tests and typecheck.

### Task 3: Premium top placement and live refresh

**Files:**
- Create: `frontend/src/components/FeaturedComboAd.tsx`
- Modify: `frontend/src/components/ComboOffersSection.tsx`
- Modify: `frontend/src/app/(store)/page.tsx`
- Modify: `frontend/src/data/catalog.ts`
- Test: `frontend/tests/combo-cart.test.mjs` or a focused promotion helper test.

- [x] Add failing tests for choosing the first active, featured, in-stock combo and excluding it from the lower list.
- [x] Run the tests and confirm they fail before the promotion selection logic exists.
- [x] Render the uploaded-image ad immediately below Header and above Hero; render remaining offers below; source offers from catalog context for cross-tab refresh.
- [x] Run frontend tests, typecheck, and production build.

### Task 4: Activate the already saved local offer and verify

- [x] Update the existing local â€œwinterâ€ combo to active and featured after the feature schema is applied; preserve its products and price.
- [x] Confirm public catalog returns it as featured/in-stock and no real order endpoint was called.
- [x] Add review regression coverage for incomplete bundles and idempotent order retries.
- [x] Allow empty catalog refresh, prevent switching offers during image upload, and preserve featured-only combo navigation.
- [x] Run backend/frontend verification, `git diff --check`, and record the final local DB state.

### User refinement: header-only combo rail
- Replaced the large campaign banner with a compact, horizontal combo-offer rail directly below the storefront navigation.
- The rail lists every active, in-stock combo (featured first), with image, bundle name, savings, price, and add-to-cart action; removed the lower homepage combo section so offers are only presented in the header.
- Verified the homepage responds 200, the rail and saved combo render, the large banner is absent, and the hero remains. Node tests (4), typecheck, and production build pass.

User refinement: Removed the combo rail from the header and replaced the full hero carousel slot with an offer combo carousel. Each active in-stock combo is a slide; featured combos sort first. The original product hero and its service strip are no longer rendered. Homepage responds 200 and includes the saved combo slide; typecheck, 4 promotion tests, and production build pass.
