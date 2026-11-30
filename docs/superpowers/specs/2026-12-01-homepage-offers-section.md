# Homepage Offer Section

## Intent

Add one separate section to the homepage so shoppers can browse discounted products and available combo offers together.

## Goals

- Show only products already marked as offered or carrying a regular price above the current price.
- Show active, in-stock combo offers with at least two items.
- Keep both kinds of offers inside one homepage section, with distinct subheadings.
- Keep the existing header options, header layout, and other homepage sections unchanged.
- Hide the section when it has no eligible products or combo offers.

## Approaches

- Add a section to the homepage that groups discounted product cards and combo cards under one heading. Selected by the user; it fits the requested homepage placement and leaves the header untouched.
- Add an Offer & Combo Offer card to the category grid that opens a separate page. Not selected because the user asked for a separate homepage section.

## Constraints

- Use the existing catalog context, `ProductCard`, combo offer data, and cart actions.
- Do not edit `Header.tsx` or header navigation data.
- Do not change the existing featured combo showcase.

## Builder decisions

- Place the new section after Top Selling so it appears before the category carousels.
- Reuse the existing eligibility rules for discounted products and live combo offers.
