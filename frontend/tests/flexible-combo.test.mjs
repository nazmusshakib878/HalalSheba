import assert from 'node:assert/strict';
import test from 'node:test';
import { flexibleComboState, flexibleComboTotals, formatKg } from '../src/lib/flexible-combo.mjs';
import { getFlexibleComboOffers, getHeaderComboOffers, getOtherAvailableComboOffers, buildComboOfferPayload } from '../src/lib/combo-promotion.mjs';

const jaggeryOffer = (overrides = {}) => ({
  id: 9,
  name: 'Choose Any 3 KG Jaggery — Free Delivery',
  type: 'flexible_weight',
  targetWeightKg: 3,
  pricingMethod: 'item_total',
  price: 0,
  discountValue: 0,
  freeDelivery: true,
  active: true,
  featured: false,
  inStock: true,
  items: [
    { variantId: 21, productId: 11, productName: 'Jhola Gur', variantName: '1 KG', price: 400, weightKg: 1, available: 10, inStock: true },
    { variantId: 22, productId: 10, productName: 'Gol Patali Gur', variantName: '1 KG', price: 450, weightKg: 1, available: 10, inStock: true },
    { variantId: 23, productId: 9, productName: 'Foil Patali Gur', variantName: '1 KG', price: 500, weightKg: 1, available: 10, inStock: true },
    { variantId: 24, productId: 11, productName: 'Jhola Gur', variantName: '500g', price: 220, weightKg: 0.5, available: 10, inStock: true },
  ],
  ...overrides,
});

test('same jaggery x3 KG is exact and can be added', () => {
  const state = flexibleComboState(jaggeryOffer(), { 21: 3 });
  assert.equal(state.status, 'exact');
  assert.equal(state.canAdd, true);
  assert.equal(state.totalWeightKg, 3);
  assert.equal(state.subtotal, 1200);
  assert.equal(state.payable, 1200);
  assert.equal(state.message, '3 KG completed — Free delivery unlocked.');
});

test('2 KG + 1 KG across two products is exact', () => {
  const state = flexibleComboState(jaggeryOffer(), { 21: 2, 22: 1 });
  assert.equal(state.status, 'exact');
  assert.equal(state.subtotal, 1250);
  assert.deepEqual(state.lines.map((line) => [line.variantId, line.quantity, line.lineWeightKg]), [[21, 2, 2], [22, 1, 1]]);
});

test('three products x 1 KG is exact, fractional weights add up too', () => {
  assert.equal(flexibleComboState(jaggeryOffer(), { 21: 1, 22: 1, 23: 1 }).status, 'exact');
  const fractional = flexibleComboState(jaggeryOffer(), { 24: 2, 21: 2 });
  assert.equal(fractional.totalWeightKg, 3);
  assert.equal(fractional.status, 'exact');
});

test('below target shows the unlock message and blocks adding', () => {
  const state = flexibleComboState(jaggeryOffer(), { 21: 2 });
  assert.equal(state.status, 'below');
  assert.equal(state.canAdd, false);
  assert.equal(state.message, 'Please select exactly 3 KG of jaggery to unlock free delivery.');
});

test('above target shows the exceed message and blocks adding', () => {
  const state = flexibleComboState(jaggeryOffer(), { 21: 2, 22: 2 });
  assert.equal(state.status, 'above');
  assert.equal(state.canAdd, false);
  assert.equal(state.message, 'The combo cannot exceed 3 KG.');
});

test('pricing methods change the payable amount, never the weight', () => {
  const fixed = flexibleComboTotals(jaggeryOffer({ pricingMethod: 'fixed_price', price: 1000 }), { 21: 1, 22: 1, 23: 1 });
  assert.equal(fixed.subtotal, 1350);
  assert.equal(fixed.payable, 1000);
  assert.equal(fixed.savings, 350);

  const percent = flexibleComboTotals(jaggeryOffer({ pricingMethod: 'discount_percent', discountValue: 10 }), { 21: 3 });
  assert.equal(percent.payable, 1080);

  const amount = flexibleComboTotals(jaggeryOffer({ pricingMethod: 'discount_amount', discountValue: 200 }), { 21: 3 });
  assert.equal(amount.payable, 1000);
});

test('flexible offers are listed for the builder but never as fixed bundles', () => {
  const fixed = { id: 1, active: true, featured: true, inStock: true, items: [{}] };
  const flexible = jaggeryOffer();
  assert.deepEqual(getFlexibleComboOffers([fixed, flexible]).map((offer) => offer.id), [9]);
  assert.deepEqual(getHeaderComboOffers([fixed, flexible]).map((offer) => offer.id), [1]);
  assert.deepEqual(getOtherAvailableComboOffers([flexible]), []);
});

test('admin payload for a flexible combo carries type, target and pricing', () => {
  const payload = buildComboOfferPayload({
    name: ' Choose Any 3 KG Jaggery ', description: '', price: '', image: '', active: true, featured: false,
    freeDelivery: true, type: 'flexible_weight', targetWeightKg: '3', pricingMethod: 'discount_percent', discountValue: '10',
    items: [{ variant_id: 21, quantity: 99 }, { variant_id: 22, quantity: 1 }],
  });
  assert.equal(payload.type, 'flexible_weight');
  assert.equal(payload.target_weight_kg, 3);
  assert.equal(payload.pricing_method, 'discount_percent');
  assert.equal(payload.discount_value, 10);
  assert.equal(payload.price, null);
  // Eligible variants are stored with quantity 1 regardless of the form.
  assert.deepEqual(payload.items, [{ variant_id: 21, quantity: 1 }, { variant_id: 22, quantity: 1 }]);
});

test('formatKg trims trailing zeros', () => {
  assert.equal(formatKg(3), '3');
  assert.equal(formatKg(0.5), '0.5');
  assert.equal(formatKg(2.25), '2.25');
});
