"use client";

import { useMemo, useState } from "react";
import { SafeImage } from "@/components/SafeImage";
import { useCatalog } from "@/context/CatalogContext";
import { useStore } from "@/context/StoreContext";
import { formatTaka, type ComboOffer } from "@/data/catalog";
import { getFlexibleComboOffers } from "@/lib/combo-promotion.mjs";
import { flexibleComboState, formatKg } from "@/lib/flexible-combo.mjs";

/**
 * Homepage builder section for flexible weight-based combos ("Choose Any
 * 3 KG Jaggery — Free Delivery"). Customers pick eligible variants and
 * quantities; the card shows the live total weight, subtotal and delivery
 * status, and only allows Add to Cart at exactly the target weight. The
 * server re-validates the whole selection at quote/order time.
 */
export function FlexibleComboSection() {
  const { comboOffers } = useCatalog();
  const offers = getFlexibleComboOffers(comboOffers);
  if (!offers.length) return null;

  return (
    <section id="flexible-combo" className="store-flexible-combo mx-auto max-w-[1320px] px-3 sm:px-6 py-7 sm:py-10">
      <div className="mb-5 sm:mb-7">
        <p className="store-eyebrow mb-2">BUILD YOUR OWN COMBO</p>
        <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">নিজের পছন্দে গুড়ের কম্বো</h2>
        <p className="mt-1.5 text-sm text-[#68766c]">পছন্দের গুড় মিলিয়ে ঠিক {formatKg(offers[0].targetWeightKg ?? 3)} কেজি করুন — ডেলিভারি সম্পূর্ণ ফ্রি।</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 items-start">
        {offers.map((offer) => (
          <FlexibleComboCard key={offer.id} offer={offer} />
        ))}
      </div>
    </section>
  );
}

function FlexibleComboCard({ offer }: { offer: ComboOffer }) {
  const { addFlexibleComboToCart } = useStore();
  const [selections, setSelections] = useState<Record<number, number>>({});
  const state = useMemo(() => flexibleComboState(offer, selections), [offer, selections]);
  const target = state.target;
  const progressPercent = Math.min(100, Math.max(0, (state.totalWeightKg / target) * 100));

  const setQuantity = (variantId: number, quantity: number) => {
    setSelections((prev) => {
      const next = { ...prev };
      if (quantity <= 0) delete next[variantId];
      else next[variantId] = quantity;
      return next;
    });
  };

  const messageClass = state.status === 'exact'
    ? 'text-emerald-700'
    : state.status === 'above'
      ? 'text-red-600'
      : 'text-[#806538]';

  return (
    <article className="store-flexible-combo-card overflow-hidden rounded-2xl border border-[#e6dcc8] bg-white shadow-[0_12px_34px_rgba(35,55,38,.07)]">
      <div className="flex gap-4 p-4 sm:p-5 pb-3">
        <div className="relative hidden xs:block sm:block w-[92px] h-[92px] shrink-0 overflow-hidden rounded-xl bg-[linear-gradient(145deg,#f8f3e7,#eee6d5)]">
          <SafeImage src={offer.image} alt={offer.name} className="h-full w-full object-contain p-2" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#9b7940]">Flexible combo · Free delivery</p>
          <h3 className="mt-1 text-lg font-semibold leading-snug text-[#173e30]">{offer.name}</h3>
          {offer.description && <p className="mt-1 text-xs leading-relaxed text-[#718078]">{offer.description}</p>}
        </div>
      </div>

      <div className="px-4 sm:px-5">
        {offer.items.map((item) => {
          const quantity = selections[item.variantId] ?? 0;
          const soldOut = item.inStock === false || (item.available ?? 0) <= 0;
          const maxQuantity = Math.max(0, item.available ?? 0);
          return (
            <div key={item.variantId} className="flex items-center gap-3 border-b border-[#f0ead9] py-2.5 last:border-0">
              <div className="min-w-0 flex-1">
                <p className="line-clamp-1 text-sm font-medium text-[#22312a]">
                  {item.productName} <span className="text-[#819087]">({item.variantName})</span>
                </p>
                <p className="mt-0.5 text-xs text-[#708076]">
                  {formatKg(item.weightKg ?? 0)} KG · {formatTaka(item.price)}
                  {soldOut && <span className="ml-2 font-semibold text-red-600">Out of stock</span>}
                </p>
              </div>
              <div className="inline-flex shrink-0 items-center rounded-lg border border-gray-300">
                <button
                  type="button"
                  aria-label={`Remove one ${item.productName}`}
                  disabled={quantity <= 0}
                  onClick={() => setQuantity(item.variantId, quantity - 1)}
                  className="flex h-10 w-10 items-center justify-center text-lg text-gray-700 transition hover:bg-gray-100 disabled:opacity-35"
                >
                  −
                </button>
                <span className="min-w-[36px] px-1 text-center text-sm font-bold text-[#222831]" aria-live="polite">{quantity}</span>
                <button
                  type="button"
                  aria-label={`Add one ${item.productName}`}
                  disabled={soldOut || quantity >= maxQuantity}
                  onClick={() => setQuantity(item.variantId, quantity + 1)}
                  className="flex h-10 w-10 items-center justify-center text-lg text-gray-700 transition hover:bg-gray-100 disabled:opacity-35"
                >
                  +
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live summary — sticky at the bottom of the card so the weight,
          free-delivery status and Add button stay reachable on mobile. */}
      <div className="sticky bottom-2 mx-3 sm:mx-4 mb-3 sm:mb-4 mt-2 rounded-xl border border-[#e2d7bd] bg-[#fcfbf7] p-3.5 shadow-[0_8px_24px_rgba(35,55,38,.10)]">
        <div className="flex items-center justify-between gap-3 text-xs font-semibold text-[#47574d]">
          <span>{formatKg(state.totalWeightKg)} KG / {formatKg(target)} KG</span>
          <span>{state.status === 'exact' && offer.freeDelivery ? 'Delivery: Free' : 'Delivery: calculated at checkout'}</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#eee6d5]" role="progressbar" aria-valuemin={0} aria-valuemax={target} aria-valuenow={state.totalWeightKg} aria-label="Combo weight progress">
          <div
            className={`h-full rounded-full transition-all duration-300 ${state.status === 'above' ? 'bg-red-500' : 'bg-[#174b39]'}`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        {state.lines.length > 0 && (
          <ul className="mt-2.5 space-y-0.5 text-xs text-[#47574d]">
            {state.lines.map((line) => (
              <li key={line.variantId} className="flex items-center justify-between gap-2">
                <span className="line-clamp-1">{line.productName} × {line.quantity}</span>
                <span className="shrink-0 font-semibold">{formatKg(line.lineWeightKg)} KG</span>
              </li>
            ))}
          </ul>
        )}
        <p className={`mt-2 text-xs font-semibold ${messageClass}`} aria-live="polite">{state.message}</p>
        <div className="mt-2.5 flex items-center justify-between gap-3">
          <div className="text-sm">
            <span className="text-[#708076]">{state.savings > 0 ? 'Combo price ' : 'Subtotal '}</span>
            <strong className="text-[#174b39]">{formatTaka(state.payable)}</strong>
            {state.savings > 0 && <span className="ml-1.5 text-xs text-[#8a948c] line-through">{formatTaka(state.subtotal)}</span>}
          </div>
          <button
            type="button"
            disabled={!state.canAdd}
            onClick={() => addFlexibleComboToCart(offer, selections)}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-[#174b39] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#236348] disabled:cursor-not-allowed disabled:bg-[#b9c4bc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b89550]"
          >
            Add to Cart
          </button>
        </div>
      </div>
    </article>
  );
}
