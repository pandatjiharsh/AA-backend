const { api, auth, createUser, createAdmin, createProduct } = require('./helpers');
const Product = require('../models/Product');

async function makeAddress(token) {
  const res = await api().post('/api/addresses').set(auth(token)).send({
    fullName: 'Ramesh Kumar', phone: '9876543210',
    addressLine1: '12 MG Road', city: 'Delhi', state: 'Delhi', pincode: '110053', type: 'home',
  });
  return res.body.address._id;
}

async function setupOrder(token, { qty = 2, paymentMethod = 'cod', price = 500 } = {}) {
  const p = await createProduct({ price, stock: 100 });
  await api().post('/api/cart/add').set(auth(token)).send({ productId: p._id, quantity: qty });
  const addressId = await makeAddress(token);
  const res = await api().post('/api/orders').set(auth(token)).send({ addressId, paymentMethod });
  return { product: p, order: res.body.order, res };
}

describe('Orders', () => {
  it('places a COD order, computes totals, and deducts stock', async () => {
    const { token } = await createUser();
    const { product, order, res } = await setupOrder(token, { qty: 2, price: 500 });
    expect(res.status).toBe(201);
    expect(order.subtotal).toBe(1000);
    expect(order.taxAmount).toBe(120); // 12% GST
    expect(order.shippingCharges).toBe(0); // subtotal > 499
    expect(order.totalAmount).toBe(1120);
    expect(order.paymentMethod).toBe('cod');

    const fresh = await Product.findById(product._id);
    expect(fresh.stock).toBe(98);
  });

  it('charges shipping when subtotal is below the free-shipping threshold', async () => {
    const { token } = await createUser();
    const p = await createProduct({ price: 100, stock: 10 });
    await api().post('/api/cart/add').set(auth(token)).send({ productId: p._id, quantity: 1 });
    const addressId = await makeAddress(token);
    const res = await api().post('/api/orders').set(auth(token)).send({ addressId, paymentMethod: 'cod' });
    expect(res.body.order.shippingCharges).toBe(50);
  });

  it('clears the cart after placing an order', async () => {
    const { token } = await createUser();
    await setupOrder(token);
    const cart = await api().get('/api/cart').set(auth(token));
    expect(cart.body.cart.items).toHaveLength(0);
  });

  it('rejects placing an order with an empty cart', async () => {
    const { token } = await createUser();
    const addressId = await makeAddress(token);
    const res = await api().post('/api/orders').set(auth(token)).send({ addressId, paymentMethod: 'cod' });
    expect(res.status).toBe(400);
  });

  it('rejects an order for an address that is not the user\'s', async () => {
    const { token } = await createUser();
    const other = await createUser();
    const addressId = await makeAddress(other.token);
    const p = await createProduct();
    await api().post('/api/cart/add').set(auth(token)).send({ productId: p._id, quantity: 1 });
    const res = await api().post('/api/orders').set(auth(token)).send({ addressId, paymentMethod: 'cod' });
    expect(res.status).toBe(404);
  });

  it('lets a user view only their own order', async () => {
    const { token } = await createUser();
    const { order } = await setupOrder(token);
    const other = await createUser();
    const res = await api().get(`/api/orders/${order._id}`).set(auth(other.token));
    expect(res.status).toBe(404);
  });

  it('cancels an order and restores stock', async () => {
    const { token } = await createUser();
    const { product, order } = await setupOrder(token, { qty: 2 });
    const res = await api().put(`/api/orders/${order._id}/cancel`).set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.order.orderStatus).toBe('cancelled');
    const fresh = await Product.findById(product._id);
    expect(fresh.stock).toBe(100);
  });

  describe('admin status transitions', () => {
    it('follows the allowed transition path', async () => {
      const { token } = await createUser();
      const { token: adminToken } = await createAdmin();
      const { order } = await setupOrder(token);
      const r1 = await api().put(`/api/orders/${order._id}/status`).set(auth(adminToken)).send({ status: 'confirmed' });
      expect(r1.status).toBe(200);
      const r2 = await api().put(`/api/orders/${order._id}/status`).set(auth(adminToken)).send({ status: 'packed' });
      expect(r2.status).toBe(200);
    });

    it('rejects an illegal transition', async () => {
      const { token } = await createUser();
      const { token: adminToken } = await createAdmin();
      const { order } = await setupOrder(token);
      const res = await api().put(`/api/orders/${order._id}/status`).set(auth(adminToken)).send({ status: 'delivered' });
      expect(res.status).toBe(400);
    });

    it('sets returnEligibleUntil when delivered', async () => {
      const { token } = await createUser();
      const { token: adminToken } = await createAdmin();
      const { order } = await setupOrder(token);
      const path = ['confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered'];
      let last;
      for (const status of path) {
        last = await api().put(`/api/orders/${order._id}/status`).set(auth(adminToken)).send({ status });
      }
      expect(last.status).toBe(200);
      expect(last.body.order.deliveredAt).toBeTruthy();
      expect(last.body.order.returnEligibleUntil).toBeTruthy();
    });

    it('blocks a normal user from changing order status', async () => {
      const { token } = await createUser();
      const { order } = await setupOrder(token);
      const res = await api().put(`/api/orders/${order._id}/status`).set(auth(token)).send({ status: 'confirmed' });
      expect(res.status).toBe(403);
    });
  });

  describe('UPI payment + verification', () => {
    it('runs the full UPI proof → admin verify flow', async () => {
      const { token } = await createUser();
      const { token: adminToken, user: admin } = await createAdmin();
      const { order } = await setupOrder(token, { paymentMethod: 'upi' });
      expect(order.paymentStatus).toBe('pending');

      // Customer submits proof
      const proof = await api().put(`/api/orders/${order._id}/payment-proof`).set(auth(token))
        .send({ upiTransactionId: 'UPI123456789' });
      expect(proof.status).toBe(200);
      expect(proof.body.order.upiTransactionId).toBe('UPI123456789');
      expect(proof.body.order.paymentStatus).toBe('pending');

      // Admin verifies
      const verify = await api().put(`/api/orders/${order._id}/verify-payment`).set(auth(adminToken));
      expect(verify.status).toBe(200);
      expect(verify.body.order.paymentStatus).toBe('paid');
      expect(verify.body.order.paymentVerifiedAt).toBeTruthy();
      expect(String(verify.body.order.paymentVerifiedBy)).toBe(String(admin._id));
    });

    it('rejects payment proof for a COD order', async () => {
      const { token } = await createUser();
      const { order } = await setupOrder(token, { paymentMethod: 'cod' });
      const res = await api().put(`/api/orders/${order._id}/payment-proof`).set(auth(token)).send({ upiTransactionId: 'X' });
      expect(res.status).toBe(400);
    });

    it('blocks a normal user from verifying a payment', async () => {
      const { token } = await createUser();
      const { order } = await setupOrder(token, { paymentMethod: 'upi' });
      const res = await api().put(`/api/orders/${order._id}/verify-payment`).set(auth(token));
      expect(res.status).toBe(403);
    });
  });
});
