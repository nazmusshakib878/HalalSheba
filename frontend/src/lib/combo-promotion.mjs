export function getFeaturedComboOffer(offers) {
  return offers.find((offer) => offer.active && offer.featured && offer.inStock && offer.items.length >= 2) ?? null;
}

export function getHeaderComboOffers(offers) {
  return offers
    .filter((offer) => offer.active && offer.inStock && offer.items.length >= 2)
    .sort((a, b) => Number(b.featured) - Number(a.featured));
}

export function getOtherAvailableComboOffers(offers) {
  const featured = getFeaturedComboOffer(offers);
  return offers.filter((offer) => offer.active && offer.inStock && offer.items.length >= 2 && offer.id !== featured?.id);
}

export function buildComboOfferPayload(form) {
  return {
    name: form.name.trim(),
    description: form.description.trim() || null,
    price: form.freeCombo ? 0 : (form.price.trim() === '' ? null : Math.round(Number(form.price) * 100)),
    image: form.image || null,
    active: Boolean(form.active),
    featured: Boolean(form.featured),
    free_delivery: Boolean(form.freeDelivery),
    items: form.items.map((item) => ({ variant_id: Number(item.variant_id), quantity: Number(item.quantity) })),
  };
}
