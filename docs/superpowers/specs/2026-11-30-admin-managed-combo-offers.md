# Admin-Managed Combo Offers

## Goal

Let an administrator configure real multi-product offers and let customers add and order each offer as one bundle.

## Behavior

- An admin can create and edit a named combo, select active product variants and quantities, upload a campaign image, set the bundle price, and activate or deactivate it. New combos are active and featured by default, with explicit controls to turn either off.
- The bundle price must be positive and no higher than the current combined component price. A bundle requires at least two distinct variants.
- The first active, featured offer with available components appears immediately below the storefront header and before the hero as a prominent advertising banner. It shows the uploaded image, included items, bundle price, and savings against current component prices. Other active offers appear in the Combo Offers section without repeating the featured offer.
- Adding a combo puts one bundle line in the cart. Quantity changes apply to whole bundles.
- Quote and order APIs accept combo IDs, look up the current server-side definition and prices, calculate savings, and reserve every component quantity. Client-supplied prices are ignored.
- Orders retain ordinary component lines and identify which combo each line came from. Existing normal cart items and coupon behavior continue working.
- Admin navigation keeps only Overview, Products, Inventory, Orders, Categories, Combo Offers, and Settings visible. Optional admin pages remain in the application but are not linked from the compact navigation.
- No live customer order is placed during implementation or verification.

## Out of scope

- Payment gateway changes, scheduled offer windows, per-customer limits, deleting products, and automatic combo creation from product tags.

## Storage and money

- Store combo prices in integer paisa, matching existing variant and order storage. Store uploaded image references with offers using the existing admin image upload endpoint.
- Persist combo component variant IDs and positive integer quantities.
- Prices and quote totals returned to the storefront use the existing public catalog convention of taka; admin mutation endpoints accept and return paisa, matching product administration.
