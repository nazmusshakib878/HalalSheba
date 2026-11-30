export function toOrderItemPayload(item) {
  if (item.comboOfferId) {
    return { combo_offer_id: item.comboOfferId, quantity: item.quantity };
  }
  return { variant_id: item.variantId || item.productId, quantity: item.quantity };
}

export function cartLineId(item) {
  return item.comboOfferId ? -item.comboOfferId : item.variantId || item.productId;
}
