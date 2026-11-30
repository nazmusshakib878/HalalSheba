"use client";

import { SafeImage } from "@/components/SafeImage";
import { ProductCard } from "@/components/ProductCard";
import { useCatalog } from "@/context/CatalogContext";
import { useStore } from "@/context/StoreContext";
import type { ComboOffer, Product } from "@/data/catalog";
import { formatTaka } from "@/data/catalog";
import { getHeaderComboOffers } from "@/lib/combo-promotion.mjs";

export function OfferZoneSection({ products }: { products: Product[] }) {
  const { comboOffers } = useCatalog();
  const { addComboOfferToCart } = useStore();
  const offeredProducts = products.filter(
    (product) =>
      Boolean(product.regularPrice && product.regularPrice > product.price) ||
      product.badgeLeft === "Offered Items" ||
      Number(product.freeDeliveryMinQuantity ?? 0) > 0 ||
      Boolean(product.variants?.some((variant) => Number(variant.freeDeliveryMinQuantity ?? (variant.freeDelivery ? 1 : 0)) > 0)),
  );
  const availableCombos: ComboOffer[] = getHeaderComboOffers(comboOffers);

  if (!offeredProducts.length && !availableCombos.length) return null;

  return (
    <section id="offer-zone" className="mx-auto max-w-[1320px] px-3 py-7 sm:px-6 sm:py-10">
      <div className="mb-5 flex items-end justify-between gap-4 border-b border-slate-200 pb-2.5 sm:mb-6 sm:pb-3">
        <div>
          <p className="store-eyebrow mb-2">EXCLUSIVE DEALS</p>
          <h2 className="text-[20px] font-semibold tracking-tight text-[#244333] sm:text-[25px]">
            বিশেষ অফার ও কম্বো অফার
          </h2>
        </div>
        <span className="shrink-0 text-[12px] font-bold uppercase tracking-wide text-[#806538] sm:text-[13px]">
          {offeredProducts.length + availableCombos.length}টি অফার
        </span>
      </div>

      {offeredProducts.length > 0 && (
        <div className="mb-7 sm:mb-9">
          <h3 className="mb-3 text-base font-semibold text-[#244333] sm:text-lg">ছাড়ের পণ্য</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {offeredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      )}

      {availableCombos.length > 0 && (
        <div>
          <h3 className="mb-3 text-base font-semibold text-[#244333] sm:text-lg">কম্বো অফার</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
            {availableCombos.map((offer) => {
              const savings = Math.max(0, offer.regularPrice - offer.price);
              return (
                <article key={offer.id} className="store-combo-card group flex h-full flex-col overflow-hidden rounded-2xl border border-[#e6dcc8] bg-white shadow-[0_12px_34px_rgba(35,55,38,.07)]">
                  <div className="relative aspect-square overflow-hidden bg-[linear-gradient(145deg,#f8f3e7,#eee6d5)]">
                    <SafeImage src={offer.image} alt={offer.name} className="h-full w-full object-contain p-4 transition-transform duration-500 group-hover:scale-105" />
                    {savings > 0 && (
                      <span className="absolute left-3 top-3 rounded-full bg-[#174b39] px-2.5 py-1 text-[10px] font-bold tracking-wide text-white">
                        SAVE {formatTaka(savings)}
                      </span>
                    )}
                    {offer.freeDelivery && (
                      <span className="absolute right-3 top-3 rounded-full bg-emerald-700 px-2.5 py-1 text-[10px] font-bold tracking-wide text-white">
                        FREE DELIVERY
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#9b7940]">Combo offer</p>
                    <h4 className="mt-1.5 line-clamp-2 text-base font-semibold leading-snug text-[#173e30]">{offer.name}</h4>
                    {offer.description && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#718078]">{offer.description}</p>}
                    <ul className="mt-3 space-y-1.5 text-xs text-[#47574d]">
                      {offer.items.map((item) => (
                        <li key={item.variantId} className="flex items-start justify-between gap-2">
                          <span className="line-clamp-1">{item.productName} <span className="text-[#819087]">({item.variantName})</span></span>
                          <span className="shrink-0 font-semibold text-[#355440]">× {item.quantity}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-auto flex flex-wrap items-end gap-x-2 gap-y-1 pt-4">
                      <span className="text-xl font-bold text-[#174b39]">{formatTaka(offer.price)}</span>
                      {offer.regularPrice > offer.price && <span className="pb-0.5 text-sm text-[#8a948c] line-through">{formatTaka(offer.regularPrice)}</span>}
                    </div>
                    <button type="button" onClick={() => addComboOfferToCart(offer)} className="mt-4 inline-flex min-h-10 w-full items-center justify-center rounded-lg bg-[#174b39] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#236348] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b89550]">
                      Add combo
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
