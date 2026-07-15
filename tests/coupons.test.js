const { api, auth, createUser, createProduct } = require('./helpers');
const Coupon = require('../models/Coupon');

const future = () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
const past = () => new Date(Date.now() - 24 * 60 * 60 * 1000);

async function addToCart(token, product, qty = 1) {
  return api().post('/api/cart/add').set(auth(token)).send({ productId: product._id, quantity: qty });
}

describe('Coupons', () => {
  it('validates a percentage coupon', async () => {
    const { token } = await createUser();
    await Coupon.create({ code: 'SAVE10', discountType: 'percentage', discountValue: 10, expiryDate: future() });
    const res = await api().post('/api/coupons/validate').set(auth(token)).send({ code: 'SAVE10', subtotal: 1000 });
    expect(res.status).toBe(200);
    expect(res.body.discount).toBe(100);
  });

  it('caps a percentage coupon at maxDiscount', async () => {
    const { token } = await createUser();
    await Coupon.create({ code: 'MAX50', discountType: 'percentage', discountValue: 50, maxDiscount: 200, expiryDate: future() });
    const res = await api().post('/api/coupons/validate').set(auth(token)).send({ code: 'MAX50', subtotal: 1000 });
    expect(res.body.discount).toBe(200);
  });

  it('rejects an expired coupon', async () => {
    const { token } = await createUser();
    await Coupon.create({ code: 'OLD', discountType: 'fixed', discountValue: 50, expiryDate: past() });
    const res = await api().post('/api/coupons/validate').set(auth(token)).send({ code: 'OLD', subtotal: 500 });
    expect(res.status).toBe(400);
  });

  it('enforces minimum order amount', async () => {
    const { token } = await createUser();
    await Coupon.create({ code: 'MIN1000', discountType: 'fixed', discountValue: 100, minOrderAmount: 1000, expiryDate: future() });
    const res = await api().post('/api/coupons/validate').set(auth(token)).send({ code: 'MIN1000', subtotal: 500 });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/minimum order/i);
  });

  it('applies a coupon to the cart and never discounts more than the cart value', async () => {
    const { token } = await createUser();
    const p = await createProduct({ price: 500 });
    await addToCart(token, p, 1); // subtotal 500
    await Coupon.create({ code: 'HUGE', discountType: 'fixed', discountValue: 10000, expiryDate: future() });
    const res = await api().post('/api/cart/coupon').set(auth(token)).send({ code: 'HUGE' });
    expect(res.status).toBe(200);
    // Fixed discount must be capped at the subtotal (regression test)
    expect(res.body.cart.couponDiscount).toBe(500);
  });

  it('rejects a coupon already used by the same user', async () => {
    const { token, user } = await createUser();
    await Coupon.create({ code: 'ONCE', discountType: 'fixed', discountValue: 50, expiryDate: future(), usedBy: [user._id] });
    const res = await api().post('/api/coupons/validate').set(auth(token)).send({ code: 'ONCE', subtotal: 500 });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/already used/i);
  });

  it('rejects when usage limit is reached', async () => {
    const { token } = await createUser();
    await Coupon.create({ code: 'LIMIT', discountType: 'fixed', discountValue: 50, expiryDate: future(), usageLimit: 1, usedCount: 1 });
    const res = await api().post('/api/coupons/validate').set(auth(token)).send({ code: 'LIMIT', subtotal: 500 });
    expect(res.status).toBe(400);
  });
});
