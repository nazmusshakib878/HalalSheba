import assert from 'node:assert/strict';
import test from 'node:test';
import { toOrderItemPayload } from '../src/lib/combo-cart.mjs';

test('serializes a combo cart line as a combo offer ID, not a product variant', () => {
  assert.deepEqual(toOrderItemPayload({ productId: -7, comboOfferId: 7, quantity: 2 }), {
    combo_offer_id: 7,
    quantity: 2,
  });
});

test('keeps normal cart items serialized as variant lines', () => {
  assert.deepEqual(toOrderItemPayload({ productId: 4, variantId: 14, quantity: 3 }), {
    variant_id: 14,
    quantity: 3,
  });
});
