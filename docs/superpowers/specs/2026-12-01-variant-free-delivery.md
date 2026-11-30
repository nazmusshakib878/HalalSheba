# Variant-Specific Free Delivery

## Intent

Let an admin mark a specific product size or variant for free delivery, such as the 1 kg honey variant, and apply that benefit consistently in the storefront and order pricing.

## Goals

- Add a default-off free-delivery flag to product variants.
- Make the flag editable for each variant in the admin product editor.
- If an order contains any flagged variant, set its delivery charge to zero for any district.
- Keep existing district rates, free-above threshold, and free-delivery coupons working.
- Show the benefit for the selected variant in product, cart, and checkout views.
- Keep the editor and storefront usable at mobile widths.

## Non-goals

- Add a time-limited promotion scheduler or quantity threshold.
- Change site-wide delivery rates or the header.

## Approaches

- Add a flag per variant and compute delivery from cart lines. Selected because the example applies only to the 1 kg size; product-level settings would accidentally grant free delivery to other sizes.
- Reuse the existing order-value threshold. It cannot target one specific item and already exists as a separate setting.

## Constraints and decisions

- The backend is authoritative for both quote and order creation.
- The benefit applies to the order if at least one free-delivery variant is present, including a component inside a combo.
- The existing site-wide threshold and free-delivery coupon remain compatible.
- Add a green delivery label only when the selected variant is eligible.
