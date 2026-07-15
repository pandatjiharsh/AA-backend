// Adversarial / real-world edge cases probing for latent bugs.
const { api, auth, createUser, createAdmin, createProduct } = require('./helpers');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');

async function makeAddress(token) {
  const res = await api().post('/api/addresses').set(auth(token)).send({
    fullName: 'Test', phone: '9876543210', addressLine1: 'x', city: 'Delhi', state: 'Delhi', pincode: '110001',
  });
  return res.body.address._id;
}

describe('Edge cases', () => {
  it('rejects checkout when a cart product was deactivated after adding', async () => {
    const { token } = await createUser();
    const p = await createProduct({ stock: 10 });
    await api().post('/api/cart/add').set(auth(token)).send({ productId: p._id, quantity: 1 });
    await Product.findByIdAndUpdate(p._id, { isActive: false });
    const addressId = await makeAddress(token);
    const res = await api().post('/api/orders').set(auth(token)).send({ addressId, paymentMethod: 'cod' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/no longer available/i);
  });

  it('rejects checkout when stock dropped below the cart quantity', async () => {
    const { token } = await createUser();
    const p = await createProduct({ stock: 10 });
    await api().post('/api/cart/add').set(auth(token)).send({ productId: p._id, quantity: 5 });
    await Product.findByIdAndUpdate(p._id, { stock: 2 });
    const addressId = await makeAddress(token);
    const res = await api().post('/api/orders').set(auth(token)).send({ addressId, paymentMethod: 'cod' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/insufficient stock/i);
  });

  it('marks a coupon as used after an order is placed with it', async () => {
    const { token, user } = await createUser();
    const p = await createProduct({ price: 500, stock: 10 });
    await api().post('/api/cart/add').set(auth(token)).send({ productId: p._id, quantity: 1 });
    await Coupon.create({ code: 'WELCOME', discountType: 'fixed', discountValue: 50, expiryDate: new Date(Date.now() + 3e10) });
    await api().post('/api/cart/coupon').set(auth(token)).send({ code: 'WELCOME' });
    const addressId = await makeAddress(token);
    const res = await api().post('/api/orders').set(auth(token)).send({ addressId, paymentMethod: 'cod' });
    expect(res.status).toBe(201);
    expect(res.body.order.couponDiscount).toBe(50);

    const coupon = await Coupon.findOne({ code: 'WELCOME' });
    expect(coupon.usedCount).toBe(1);
    expect(coupon.usedBy.map(String)).toContain(String(user._id));
  });

  it('does not allow a non-positive cart quantity', async () => {
    const { token } = await createUser();
    const p = await createProduct({ stock: 10 });
    const res = await api().post('/api/cart/add').set(auth(token)).send({ productId: p._id, quantity: 0 });
    expect(res.status).toBe(400);
  });

  it('surfaces a friendly duplicate-email error on profile update', async () => {
    const a = await createUser({ email: 'taken@example.com', mobile: '9811111112' });
    const b = await createUser({ email: 'mover@example.com', mobile: '9811111113' });
    const res = await api().put('/api/auth/update-profile').set(auth(b.token)).send({ email: 'taken@example.com' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/already exists/i);
    // The other user's email must be unchanged
    const login = await api().post('/api/auth/login').send({ identifier: 'taken@example.com', password: 'password123' });
    expect(login.status).toBe(200);
  });

  it('can update the status of a legacy "online" payment order (enum back-compat)', async () => {
    const { token } = await createUser();
    const { token: adminToken } = await createAdmin();
    const p = await createProduct({ stock: 10 });
    await api().post('/api/cart/add').set(auth(token)).send({ productId: p._id, quantity: 1 });
    const addressId = await makeAddress(token);
    const order = (await api().post('/api/orders').set(auth(token)).send({ addressId, paymentMethod: 'cod' })).body.order;
    // Simulate a legacy order stored with the removed 'online' method
    const Order = require('../models/Order');
    await Order.updateOne({ _id: order._id }, { $set: { paymentMethod: 'online' } });

    const res = await api().put(`/api/orders/${order._id}/status`).set(auth(adminToken)).send({ status: 'confirmed' });
    expect(res.status).toBe(200);
    expect(res.body.order.orderStatus).toBe('confirmed');
  });

  it('prevents cancelling an order that has already shipped', async () => {
    const { token } = await createUser();
    const { token: adminToken } = await createAdmin();
    const p = await createProduct({ stock: 10 });
    await api().post('/api/cart/add').set(auth(token)).send({ productId: p._id, quantity: 1 });
    const addressId = await makeAddress(token);
    const order = (await api().post('/api/orders').set(auth(token)).send({ addressId, paymentMethod: 'cod' })).body.order;
    for (const status of ['confirmed', 'packed', 'shipped']) {
      await api().put(`/api/orders/${order._id}/status`).set(auth(adminToken)).send({ status });
    }
    const res = await api().put(`/api/orders/${order._id}/cancel`).set(auth(token));
    expect(res.status).toBe(400);
  });
});
