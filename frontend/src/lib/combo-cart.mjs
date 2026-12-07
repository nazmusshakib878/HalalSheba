export function toOrderItemPayload(item) {
  if (item.comboOfferId && item.flexibleCombo) {
    // A flexible weight-based combo line: one combo per line, with the
    // customer's chosen components. The server re-validates eligibility,
    // total weight, prices and stock — nothing here is trusted.
    return {
      flexible_combo_offer_id: item.comboOfferId,
      quantity: 1,
      selections: (item.comboSelections ?? []).map((selection) => ({
        variant_id: selection.variantId,
        quantity: selection.quantity,
      })),
    };
  }
  if (item.comboOfferId) {
    return { combo_offer_id: item.comboOfferId, quantity: item.quantity };
  }
  return { variant_id: item.variantId || item.productId, quantity: item.quantity };
}

export function cartLineId(item) {
  return item.comboOfferId ? -item.comboOfferId : item.variantId || item.productId;
}
