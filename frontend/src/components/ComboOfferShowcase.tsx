"use client";

import { useState } from "react";
import { SafeImage } from "@/components/SafeImage";
import { useCatalog } from "@/context/CatalogContext";
import { useStore } from "@/context/StoreContext";
import { formatTaka, type ComboOffer } from "@/data/catalog";
import { getHeaderComboOffers } from "@/lib/combo-promotion.mjs";

export function ComboOfferShowcase() {
  const { comboOffers } = useCatalog();
  const { addComboOfferToCart } = useStore();
  const offers: ComboOffer[] = getHeaderComboOffers(comboOffers);
  const [activeIndex, setActiveIndex] = useState(0);
  if (!offers.length) return null;

  const index = activeIndex % offers.length;
  const offer = offers[index];
  const savings = Math.max(0, offer.regularPrice - offer.price);
  const move = (step: number) => setActiveIndex((current) => (current + step + offers.length) % offers.length);

  return (
    <section className="store-hero-wrap" aria-label="Combo offers">
      <div className="store-hero store-hero--honey" role="region" aria-roledescription="carousel" aria-label={`${offer.name}, combo offer`}>
        <div className="store-hero-copy">
          <p className="store-hero-kicker"><span aria-hidden="true" /> HALAL SHEBA <span className="store-hero-kicker-divider">/</span> COMBO OFFER {String(index + 1).padStart(2, "0")}</p>
          <h1>{offer.name}<br /><em>{savings > 0 ? "একসাথে নিন, সাশ্রয় করুন" : offer.freeDelivery ? "ফ্রি ডেলিভারি অফার" : "কম্বো অফার"}</em></h1>
          <p className="store-hero-description">{offer.description || offer.items.map((item) => `${item.productName} · ${item.variantName} × ${item.quantity}`).join("  +  ")}</p>
          <div className="store-hero-actions">
            <button type="button" onClick={() => addComboOfferToCart(offer)} className="store-primary-link inline-flex items-center gap-3 text-sm font-bold text-white">
              কম্বোটি নিন <span aria-hidden="true">↗</span>
            </button>
            <span className="store-combo-showcase-pricing">
              <strong>{formatTaka(offer.price)}</strong>
              {offer.regularPrice > offer.price && <del>{formatTaka(offer.regularPrice)}</del>}
              {savings > 0 && <span>Save {formatTaka(savings)}</span>}
              {offer.freeDelivery && <span>Free delivery</span>}
            </span>
          </div>
        </div>
        <div className="store-hero-visual">
          <SafeImage src={offer.image} alt={offer.name} fetchPriority="high" className="store-hero-photo" />
          <div className="store-photo-caption"><span>HALAL SHEBA · COMBO {String(index + 1).padStart(2, "0")}</span><strong>{offer.items.length}টি পণ্যের প্যাকেজ</strong></div>
        </div>
        {offers.length > 1 && <div className="store-slider-controls">
          <div className="store-slide-dots">{offers.map((item, dotIndex) => <button key={item.id} type="button" aria-label={`${item.name} combo দেখুন`} aria-pressed={dotIndex === index} onClick={() => setActiveIndex(dotIndex)}><span className={dotIndex === index ? "is-active" : ""} /></button>)}</div>
          <button type="button" aria-label="Previous combo" onClick={() => move(-1)}>‹</button>
          <button type="button" aria-label="Next combo" onClick={() => move(1)}>›</button>
        </div>}
      </div>
    </section>
  );
}
