import assert from 'node:assert/strict';
import test from 'node:test';
import { buildComboOfferPayload, getFeaturedComboOffer, getHeaderComboOffers, getOtherAvailableComboOffers } from '../src/lib/combo-promotion.mjs';

const offer = (id, overrides = {}) => ({ id, active: true, featured: false, inStock: true, items: [{}, {}], ...overrides });

test('selects the first active, featured, available offer for the homepage ad', () => {
  const offers = [
    offer(1),
    offer(2, { active: false, featured: true }),
    offer(3, { inStock: false, featured: true }),
    offer(4, { featured: true }),
  ];
  assert.equal(getFeaturedComboOffer(offers)?.id, 4);
});

test('keeps other active offers in the lower list without duplicating the homepage ad', () => {
  const offers = [offer(1, { featured: true }), offer(2), offer(3, { active: false })];
  assert.deepEqual(getOtherAvailableComboOffers(offers).map((entry) => entry.id), [2]);
});

test('shows every available combo in the header with featured offers first', () => {
  const offers = [offer(1), offer(2, { featured: true }), offer(3, { active: false, featured: true }), offer(4, { inStock: false })];
  assert.deepEqual(getHeaderComboOffers(offers).map((entry) => entry.id), [2, 1]);
});

test('sends the uploaded image and publish choices with the admin save request', () => {
  assert.deepEqual(buildComboOfferPayload({
    name: ' Winter Set ', description: '  Family offer ', price: '1250.50',
    image: '/api/media/products/winter.webp', active: true, featured: true, freeDelivery: false,
    items: [{ variant_id: 17, quantity: 2 }, { variant_id: 29, quantity: 1 }],
  }), {
    name: 'Winter Set', description: 'Family offer', price: 125050,
    image: '/api/media/products/winter.webp', active: true, featured: true, free_delivery: false,
    items: [{ variant_id: 17, quantity: 2 }, { variant_id: 29, quantity: 1 }],
  });
});

test('leaves combo price empty when free delivery is selected', () => {
  assert.deepEqual(buildComboOfferPayload({
    name: 'Honey Set', description: '', price: '', image: '', active: true, featured: false, freeDelivery: true,
    items: [{ variant_id: 17, quantity: 2 }, { variant_id: 29, quantity: 1 }],
  }), {
    name: 'Honey Set', description: null, price: null, image: null,
    active: true, featured: false, free_delivery: true,
    items: [{ variant_id: 17, quantity: 2 }, { variant_id: 29, quantity: 1 }],
  });
});
