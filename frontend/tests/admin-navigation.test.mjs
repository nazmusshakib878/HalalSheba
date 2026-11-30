import assert from 'node:assert/strict';
import test from 'node:test';
import { primaryAdminLinks } from '../src/lib/admin-navigation.mjs';

test('admin navigation shows only the essential business tools', () => {
  assert.deepEqual(primaryAdminLinks.map(([, label]) => label), [
    'Overview', 'Products', 'Inventory', 'Orders', 'Categories', 'Combo Offers', 'Settings',
  ]);
});

test('optional admin sections are not exposed in the primary navigation', () => {
  const labels = primaryAdminLinks.map(([, label]) => label);
  for (const label of ['Brands', 'Customers', 'Coupons', 'Analytics', 'Reviews', 'Activity log', 'My account']) {
    assert.ok(!labels.includes(label), `${label} should be removed from the minimal menu`);
  }
});
