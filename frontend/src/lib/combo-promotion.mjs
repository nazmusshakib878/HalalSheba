import { isFlexibleComboOffer } from './flexible-combo.mjs';

export { isFlexibleComboOffer };

export function getFeaturedComboOffer(offers) {
  return offers.find((offer) => !isFlexibleComboOffer(offer) && offer.active && offer.featured && offer.inStock && offer.items.length >= 1) ?? null;
}

export function getHeaderComboOffers(offers) {
  return offers
    .filter((offer) => !isFlexibleComboOffer(offer) && offer.active && offer.inStock && offer.items.length >= 1)
    .sort((a, b) => Number(b.featured) - Number(a.featured));
}

export function getOtherAvailableComboOffers(offers) {
  const featured = getFeaturedComboOffer(offers);
  return offers.filter((offer) => !isFlexibleComboOffer(offer) && offer.active && offer.inStock && offer.items.length >= 1 && offer.id !== featured?.id);
}

// Flexible weight-based combos are advertised through their own builder
// section: they cannot be added to the cart as a fixed bundle, so they are
// excluded from every fixed-combo surface above.
export function getFlexibleComboOffers(offers) {
  return offers
    .filter((offer) => isFlexibleComboOffer(offer) && offer.active && offer.items.length >= 1)
    .sort((a, b) => Number(b.featured) - Number(a.featured));
}

export function buildComboOfferPayload(form) {
  const base = {
    name: form.name.trim(),
    description: form.description.trim() || null,
    image: form.image || null,
    active: Boolean(form.active),
    featured: Boolean(form.featured),
    free_delivery: Boolean(form.freeDelivery),
  };
  if (form.type === 'flexible_weight') {
    const pricingMethod = form.pricingMethod || 'item_total';
    return {
      ...base,
      type: 'flexible_weight',
      target_weight_kg: Number(form.targetWeightKg) || 3,
      pricing_method: pricingMethod,
      // Fixed price reuses the price field; discounts travel in
      // discount_value (taka -> paisa for amounts, a plain percent otherwise).
      price: pricingMethod === 'fixed_price' && form.price.trim() !== '' ? Math.round(Number(form.price) * 100) : null,
      discount_value: pricingMethod === 'discount_amount'
        ? Math.round((Number(form.discountValue) || 0) * 100)
        : pricingMethod === 'discount_percent'
          ? Math.round(Number(form.discountValue) || 0)
          : null,
      // Eligible variants: quantity is meaningless and stored as 1.
      items: form.items.map((item) => ({ variant_id: Number(item.variant_id), quantity: 1 })),
    };
  }
  return {
    ...base,
    price: form.price.trim() === '' ? null : Math.round(Number(form.price) * 100),
    items: form.items.map((item) => ({ variant_id: Number(item.variant_id), quantity: Number(item.quantity) })),
  };
}
