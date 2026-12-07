// Pure helpers for flexible weight-based combo offers (backend type
// 'flexible_weight'). A selection is a plain object mapping variantId ->
// quantity. Prices are in taka, exactly as the public combo payload sends
// them. The server re-validates everything at quote/order time; these
// helpers only drive the live UI (progress, totals, messages).

export function isFlexibleComboOffer(offer) {
  return offer?.type === 'flexible_weight';
}

export function formatKg(value) {
  const rounded = Math.round((Number(value) || 0) * 1000) / 1000;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function flexibleComboTotals(offer, selections) {
  const itemsById = new Map((offer?.items ?? []).map((item) => [item.variantId, item]));
  let totalWeightKg = 0;
  let subtotal = 0;
  const lines = [];
  for (const [variantId, quantity] of Object.entries(selections ?? {})) {
    const qty = Math.max(0, Math.floor(Number(quantity) || 0));
    const item = itemsById.get(Number(variantId));
    if (!item || qty === 0) continue;
    const weightKg = (Number(item.weightKg) || 0) * qty;
    totalWeightKg += weightKg;
    subtotal += (Number(item.price) || 0) * qty;
    lines.push({ ...item, quantity: qty, lineWeightKg: weightKg });
  }
  totalWeightKg = Math.round(totalWeightKg * 1000) / 1000;

  let payable = subtotal;
  if (offer?.pricingMethod === 'fixed_price') {
    payable = Number(offer.price) || 0;
  } else if (offer?.pricingMethod === 'discount_amount') {
    payable = Math.max(0, subtotal - (Number(offer.discountValue) || 0));
  } else if (offer?.pricingMethod === 'discount_percent') {
    const percent = Math.min(100, Math.max(0, Number(offer.discountValue) || 0));
    payable = subtotal - Math.round(subtotal * percent) / 100;
  }

  return { totalWeightKg, subtotal, payable, savings: Math.max(0, subtotal - payable), lines };
}

export function flexibleComboState(offer, selections) {
  const target = Number(offer?.targetWeightKg) || 3;
  const { totalWeightKg, subtotal, payable, lines } = flexibleComboTotals(offer, selections);
  const targetLabel = formatKg(target);
  if (totalWeightKg < target - 0.0005) {
    return {
      status: 'below', totalWeightKg, subtotal, payable, lines, target,
      message: `Please select exactly ${targetLabel} KG of jaggery to unlock free delivery.`,
      canAdd: false,
    };
  }
  if (totalWeightKg > target + 0.0005) {
    return {
      status: 'above', totalWeightKg, subtotal, payable, lines, target,
      message: `The combo cannot exceed ${targetLabel} KG.`,
      canAdd: false,
    };
  }
  return {
    status: 'exact', totalWeightKg, subtotal, payable, lines, target,
    message: `${targetLabel} KG completed — Free delivery unlocked.`,
    canAdd: true,
  };
}
