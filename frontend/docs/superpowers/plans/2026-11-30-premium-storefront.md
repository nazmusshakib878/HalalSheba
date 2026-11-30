# Premium Storefront Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give HalalSheba a cohesive, attractive premium storefront on desktop and mobile while retaining its existing pages, content, logo, and shopping behavior.

**Architecture:** Keep the current Next.js App Router structure and existing components. Add a coordinated storefront design layer in `globals.css`, then refine shared navigation, home/product/collection components, and utility pages in place. Preserve the existing accessible hero carousel, data sources, and backend contracts.

**Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind CSS 4, existing custom CSS.

**Spec:** `docs/superpowers/specs/2026-11-30-premium-storefront-design.md`

## Global Constraints

- Use the existing cream, deep emerald, silver logo, and restrained warm gold identity.
- Keep all product text, URLs, assets, API contracts, and purchase behavior intact except visual presentation.
- Keep stock rules, cart/order behavior, and backend code unchanged.
- Keep the existing slider controls and reduced-motion behavior.
- Do not add dependencies.
- Keep work local; do not commit or push.

## Review Focus

- Mobile header and hero fit at 360px without clipping or horizontal overflow.
- Bengali text remains legible with existing font fallbacks and line heights.
- Product cards retain readable size, price, variant and purchase controls.
- Checkout forms retain clear focus, validation and disabled states.
- Reduced-motion users do not get forced transitions or autoplay.

### Task 1: Shared premium design tokens and storefront surfaces

**Files:** Modify `src/app/globals.css`.

- [ ] Define reusable colors, subtle backgrounds, radii, borders, typography and shadows through root tokens and scoped storefront classes.
- [ ] Refine hero, service strip, section headings, product cards, collection spotlight, info pages and responsive breakpoints.
- [ ] Preserve reduced-motion and focus-visible behavior.
- [ ] Check the relevant pages at 360, 390, 768, 1024 and 1440px.

### Task 2: Header, logo and footer polish

**Files:** Modify `src/components/Header.tsx`, `src/components/Footer.tsx`, `src/components/Icons.tsx`.

- [ ] Refine the premium logo badge, search field, action controls, dropdown surfaces, mobile menu and footer surfaces using shared tokens.
- [ ] Keep the existing silver logo image and all destinations/actions.
- [ ] Check the logo and navigation at mobile, tablet and desktop widths.

### Task 3: Homepage content and sliders

**Files:** Modify `src/components/HeroSection.tsx`, `src/components/ProductCard.tsx`, `src/components/ProductCarouselSection.tsx`, `src/components/TopSellingSection.tsx`, `src/components/BrandCarousel.tsx`, `src/components/TestimonialsSection.tsx`, and only if needed `src/components/FeaturedCategories.tsx`.

- [ ] Give the hero slider a premium editorial treatment using existing slide data and image assets.
- [ ] Make product cards and category/brand/testimonial sections visually consistent and touch-friendly.
- [ ] Preserve carousel interactions, content, reduced-motion behavior, stock disabling and cart/wishlist behavior.
- [ ] Check the homepage at the five target viewport widths.

### Task 4: Catalog, product, checkout and information pages

**Files:** Modify `src/app/(store)/collections/[slug]/page.tsx`, `src/app/(store)/products/[slug]/page.tsx`, `src/app/(store)/all-brands/page.tsx`, `src/app/(store)/checkout/page.tsx`, `src/components/InfoPage.tsx`, and page styles in `src/app/globals.css`.

- [ ] Apply the same surface, type, form and button system to product detail, collection filters/cards, all brands, checkout and information pages.
- [ ] Preserve content/data, route behavior, validation and backend interactions.
- [ ] Check key routes and five target viewport widths.

### Task 5: Final local verification

**Files:** No additional source changes unless a visual regression is found.

- [ ] Run `npm run typecheck` and a production build using `NEXT_DIST_DIR=.next-premium-review` to avoid colliding with the running dev server.
- [ ] Inspect `git diff --check` and `git status`; keep existing untracked media and prior user files unstaged.
- [ ] Leave all work local; do not commit or push.