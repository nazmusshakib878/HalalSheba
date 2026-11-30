# Premium storefront design

## Intent

Create a cohesive, polished shopping experience that feels premium and trustworthy while remaining welcoming to HalalSheba's Bengali-speaking customers. The user has no fixed reference or preferred style and delegated visual choices to the implementer. Success means the existing storefront feels like one deliberate brand across home, catalog, product, checkout and support pages, with a more attractive hero slider and strong small-screen presentation.

## Goals

- Keep the existing silver HalalSheba logo and make it stand out on a restrained deep-emerald badge.
- Use warm cream surfaces, deep emerald for trust/actions, and limited brushed-gold accents.
- Improve hierarchy, spacing, readability, product imagery and interaction affordances across the storefront.
- Make the existing home hero carousel feel editorial and visually striking without changing its content or behavior.
- Maintain responsive layouts from small phones through desktop.
- Preserve all current commerce flows, route destinations, data, Bengali content and API contracts.
- Keep changes local and reversible; no commit or push.

## Non-goals

- No backend/schema/API or inventory behavior changes.
- No replacement logo, new product copy, fabricated product photography, dependencies, or new routes.
- No admin redesign unless shared global styles would otherwise alter it.
- No publishing or remote repository operations.

## Approaches

1. **Small polish:** adjust only color, spacing and borders. Lowest risk but insufficient to make the full interface feel newly designed.
2. **Cohesive premium refresh (selected):** keep existing layouts and interactions, establish a consistent emerald/cream/gold system, improve shared components, cards, hero, forms and page surfaces. Best balance of visual impact and preserving familiar shopping behavior.
3. **Dark luxury redesign:** apply dark surfaces broadly with silver and gold. Rejected because it reduces product-photo and Bengali text readability and conflicts with the current light storefront.

## Design calls

- Use a calm cream canvas, dark emerald panels/actions, muted gold rules/badges and soft botanical neutrals for cards.
- Keep the main header light and the announcement strip/footer richer green to anchor the silver logo.
- Give the hero slider an editorial composition with its existing images and prominent text/actions; preserve manual controls, touch swipe, pause behavior and reduced-motion support.
- Use soft elevation, rounded but not bubbly cards, clear focus rings and comfortable tap targets.
- Retain the existing mobile bottom navigation and route layout.

## Scope and implementation

- Shared token and presentation styles in `frontend/src/app/globals.css`.
- Shared navigation/brand in `frontend/src/components/Header.tsx`, `Footer.tsx`, and `Icons.tsx`.
- Homepage slider and section surfaces in `HeroSection.tsx`, `ProductCard.tsx`, `ProductCarouselSection.tsx`, `TopSellingSection.tsx`, `BrandCarousel.tsx`, `TestimonialsSection.tsx`, and `FeaturedCategories.tsx` if required.
- Catalog/product/checkout/info views in `frontend/src/app/(store)/collections/[slug]/page.tsx`, `products/[slug]/page.tsx`, `all-brands/page.tsx`, `checkout/page.tsx`, and `frontend/src/components/InfoPage.tsx`.
- Existing local build output `.next-production/` and user media `frontend/public/images/hero-honey-poster.jpg`, `frontend/public/videos/` are pre-existing/untracked and must not be staged, removed or overwritten.

## Constraints

- Existing Next.js/Tailwind stack only; no new packages.
- Preserve all copy, assets, links, product/order/cart/wishlist/stock logic and server requests.
- Do not change backend files.
- Verify at 360, 390, 768, 1024 and 1440px; avoid horizontal overflow and respect reduced motion.
- User requests local work only and explicitly says not to push absent a separate request.