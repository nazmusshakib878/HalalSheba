# Admin-Managed Combo Offers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let admins configure multi-product bundles and let customers add and order them at server-validated prices.

**Architecture:** Persist offers and variant quantities in Laravel tables. Expose active offers in the public catalog and authenticated CRUD for admins. The order service expands each combo into normal order item rows, calculates the bundle discount from database prices, and reserves component stock. Next.js carries a single combo cart line and makes the admin offer editor accessible from the primary navigation.

**Tech Stack:** Laravel 12, SQLite/PostgreSQL-compatible schema builder, PHPUnit, Next.js 15, React/TypeScript.

**Spec:** `docs/superpowers/specs/2026-11-30-admin-managed-combo-offers.md`

## Global Constraints

- Prices stored in the backend are integer paisa; storefront prices are taka.
- Bundle definitions and totals come from server data, never client-provided prices.
- Preserve current individual-product cart and checkout behavior.
- Do not place a real production order while verifying.

## Review Focus

- An offer price above the current component sum is rejected during save.
- Missing/duplicate components and non-positive quantities are rejected.
- Changes to a component price do not permit a bundle sale above its current component value.
- An offer deactivated after entering the cart is rejected at quote/order time.
- A bundle order reserves all component quantities and never over-reserves stock.

---

### Task 1: Persist and manage combo offers in Laravel

**Files:**
- Create: `backend/database/migrations/*_create_combo_offers_tables.php`
- Create: `backend/app/Http/Controllers/ComboOfferController.php`
- Modify: `backend/routes/web.php`
- Modify: `backend/app/Http/Controllers/CatalogController.php`
- Test: `backend/tests/Feature/ComboOfferTest.php`

**Interfaces:**
- Public `GET /api/combo-offers` and catalog field `comboOffers` return active offers in taka with component names, quantities, regular component prices, and availability.
- Admin `GET /api/admin/combo-offers`, `POST /api/admin/combo-offers`, `PUT /api/admin/combo-offers/{id}` use prices in paisa and return components with variant/product metadata.
- Admin payload: `{name, description?, price, active, items:[{variant_id, quantity}]}`.

- [x] **Step 1: Write failing feature tests** for protected admin routes, offer create/update, invalid offers, and public active-offer serialization.
- [x] **Step 2: Run tests and verify failure** because routes/tables/controller do not exist yet.
- [x] **Step 3: Add schema, admin CRUD, validation, audit logging, and public serialization**; invalidate catalog cache after writes.
- [x] **Step 4: Run combo feature tests and verify pass.**

### Task 2: Price bundles and reserve component inventory

**Files:**
- Modify: `backend/app/Services/OrderService.php`
- Modify: `backend/app/Http/Controllers/OrderController.php`
- Modify: combo migration to add combo metadata to order item rows if required by the test.
- Test: `backend/tests/Feature/ComboOfferTest.php`

**Interfaces:**
- A line is either `{variant_id, quantity}` or `{combo_offer_id, quantity}`; exactly one ID is allowed.
- Quote/order totals come from current component prices and stored offer price; an order records each component line and its `combo_offer_id`/name.
- Stored order discount includes bundle savings plus coupon discount; quote response includes `combo_discount` separately and preserves the existing coupon `discount` field.

- [x] **Step 1: Write failing tests** for quote savings, tampered client price ignored, order component rows/reservation, inactive offer rejection, and insufficient stock.
- [x] **Step 2: Run tests and verify failure** on missing combo line support.
- [x] **Step 3: Expand combo lines from database definitions inside `OrderService`;** calculate gross subtotal, bundle savings, coupon savings and delivery consistently; lock and reserve all component variants in the existing transaction.
- [x] **Step 4: Run combo and existing commerce feature tests and verify pass.**

### Task 3: Carry combo definitions through storefront and cart

**Files:**
- Modify: `frontend/src/data/catalog.ts`
- Modify: `frontend/src/lib/catalog-server.ts`
- Modify: `frontend/src/context/CatalogContext.tsx`
- Modify: `frontend/src/context/StoreContext.tsx`
- Modify: `frontend/src/components/CartDrawer.tsx`
- Modify: `frontend/src/app/(store)/checkout/page.tsx`
- Modify: `frontend/src/app/(store)/page.tsx`
- Create/modify: `frontend/src/components/ComboOffersSection.tsx`

- [x] **Step 1: Implement combo types and map combo API responses**; ensure server fallback uses an empty combo list.
- [x] **Step 2: Add a failing cart/order serialization test** if a compatible frontend test runner exists; otherwise verify bundle line serialization with a minimal pure helper and Node test.
- [x] **Step 3: Implement combo card, add-to-cart, quantity/remove behavior, and combo-aware quote/order payloads.**
- [x] **Step 4: Run the frontend test/typecheck and production build.**

### Task 4: Admin editor and focused navigation

**Files:**
- Create: `frontend/src/components/admin/ComboOffers.tsx`
- Modify: `frontend/src/components/admin/AdminShell.tsx`
- Modify: `frontend/src/app/admin/[[...segments]]/page.tsx`
- Modify: `frontend/src/app/admin/admin.css`
- Modify: `frontend/src/components/admin/Orders.tsx` to identify combo components in admin order details.

- [x] **Step 1: Add admin route/menu test or a focused component test** for primary links and secondary “More tools” links.
- [x] **Step 2: Run the test to verify failure** with the current navigation/routes.
- [x] **Step 3: Build an editor with name, description, variant/quantity rows, bundle price, savings preview, active control, and safe save/error states;** keep less-used existing routes reachable in “More tools”.
- [x] **Step 4: Run frontend checks and build; inspect final diff and verify no real order endpoint was invoked.**

## Execution Notes

- Backend route middleware already provides admin authentication; reuse it.
- Use existing admin inventory/product API shapes for component choices; variant prices arrive in paisa.
- Keep all database writes transactional and use `Audit::record` for create/update.
