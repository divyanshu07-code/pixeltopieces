import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const sharp = require('../apps/api/node_modules/sharp');
const api = process.env.API_BASE_URL || 'http://127.0.0.1:13000/api/v1';

// Run against the local Compose stack after applying migrations and seeding.
test('concurrent checkouts receive distinct order numbers', async () => {
  const signup = await fetch(`${api}/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Concurrency Test', email: `order-race-${Date.now()}@example.com`, password: 'LocalTestPass2026!' }),
  });
  assert.equal(signup.status, 201);
  const cookie = signup.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie);

  const png = await sharp({ create: { width: 1075, height: 661, channels: 3, background: '#173424' } }).png().toBuffer();
  const form = new FormData();
  form.append('file', new Blob([png], { type: 'image/png' }), 'test.png');
  const upload = await fetch(`${api}/uploads`, { method: 'POST', body: form });
  assert.ok(upload.ok);
  const { fileId } = await upload.json();
  const headers = { 'Content-Type': 'application/json', Cookie: cookie };
  const cart = await fetch(`${api}/cart/items`, {
    method: 'POST', headers,
    body: JSON.stringify({ productId: 'visiting-cards', quantity: 1000, artworkFileId: fileId, options: { shape: 'rounded' } }),
  });
  assert.ok(cart.ok);

  const payload = JSON.stringify({
    customerName: 'Concurrency Test', customerEmail: 'order-test@example.com', customerPhone: '9876543210',
    shippingAddress: { street: 'Test Street 10', city: 'Bengaluru', state: 'Karnataka', pincode: '560103' },
    shippingMethod: 'standard',
  });
  const responses = await Promise.all(Array.from({ length: 4 }, () => fetch(`${api}/orders`, { method: 'POST', headers, body: payload })));
  for (const response of responses) assert.equal(response.status, 201);
  const orders = await Promise.all(responses.map(response => response.json()));
  assert.equal(new Set(orders.map(order => order.orderNumber)).size, orders.length);
});
