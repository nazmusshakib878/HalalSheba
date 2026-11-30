"use client";

import { SafeImage } from "@/components/SafeImage";
import { useCatalog } from "@/context/CatalogContext";
import { useStore } from "@/context/StoreContext";
import type { ComboOffer } from "@/data/catalog";
import { formatTaka } from "@/data/catalog";
import { getOtherAvailableComboOffers } from "@/lib/combo-promotion.mjs";

export function ComboOffersSection() {
  const { comboOffers } = useCatalog();
  const { addComboOfferToCart } = useStore();
  const availableOffers: ComboOffer[] = getOtherAvailableComboOffers(comboOffers);
  if (!availableOffers.length) return null;

  return (
    <section id="combo-offers" className="store-combo-offers mx-auto max-w-[1320px] px-3 sm:px-6 py-7 sm:py-10">
      <div className="store-combo-heading mb-5 sm:mb-7 flex items-end justify-between gap-4">
        <div>
          <p className="store-eyebrow mb-2">BUNDLE &amp; SAVE</p>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">কম্বো অফার</h2>
          <p className="mt-1.5 text-sm text-[#68766c]">পছন্দের পণ্য একসাথে নিন, সাশ্রয় করুন।</p>
        </div>
        <span className="hidden sm:inline-flex rounded-full border border-[#e2d7bd] bg-white/75 px-3 py-1.5 text-xs font-semibold text-[#806538]">
          {availableOffers.length}টি অফার
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
        {availableOffers.map((offer) => {
          const savings = Math.max(0, offer.regularPrice - offer.price);
          return (
            <article key={offer.id} className="store-combo-card group overflow-hidden rounded-2xl border border-[#e6dcc8] bg-white shadow-[0_12px_34px_rgba(35,55,38,.07)]">
              <div className="flex min-h-[190px] sm:min-h-[210px]">
                <div className="relative w-[36%] min-w-[118px] overflow-hidden bg-[linear-gradient(145deg,#f8f3e7,#eee6d5)]">
                  <SafeImage src={offer.image} alt={offer.name} className="h-full w-full object-contain p-3 sm:p-4 transition-transform duration-500 group-hover:scale-105" />
                  {savings > 0 && <span className="absolute left-3 top-3 rounded-full bg-[#174b39] px-2.5 py-1 text-[10px] font-bold tracking-wide text-white">SAVE {formatTaka(savings)}</span>}
                </div>
                <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-5">
                  <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#9b7940]">Curated bundle</p>
                  <h3 className="mt-1.5 line-clamp-2 text-lg font-semibold leading-snug text-[#173e30]">{offer.name}</h3>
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
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-[#eee8dc] bg-[#fcfbf7] px-4 py-3.5 sm:px-5">
                <span className="text-xs font-medium text-[#708076]">{offer.items.length}টি পণ্য এক প্যাকেজে</span>
                <button type="button" onClick={() => addComboOfferToCart(offer)} className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#174b39] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#236348] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b89550]">
                  Add combo
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
