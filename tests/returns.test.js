const { api, auth, createUser, createAdmin, createProduct } = require('./helpers');
const Product = require('../models/Product');

// Deliver an order for the given line items: [{ product, quantity }]
async function deliveredOrderWith(token, adminToken, lines) {
  for (const l of lines) {
    await api().post('/api/cart/add').set(auth(token)).send({ productId: l.product._id, quantity: l.quantity });
  }
  const addr = await api().post('/api/addresses').set(auth(token)).send({
    fullName: 'Sita', phone: '9876543210', addressLine1: '5 Park St', city: 'Delhi', state: 'Delhi', pincode: '110001',
  });
  const order = (await api().post('/api/orders').set(auth(token)).send({ addressId: addr.body.address._id, paymentMethod: 'cod' })).body.order;
  for (const status of ['confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered']) {
    await api().put(`/api/orders/${order._id}/status`).set(auth(adminToken)).send({ status });
  }
  return order;
}

async function deliveredOrder(token, adminToken) {
  const p = await createProduct({ price: 500, stock: 20 });
  return deliveredOrderWith(token, adminToken, [{ product: p, quantity: 1 }]);
}

describe('Returns', () => {
  it('creates a return request for a delivered order', async () => {
    const { token } = await createUser();
    const { token: adminToken } = await createAdmin();
    const order = await deliveredOrder(token, adminToken);
    const res = await api().post('/api/returns').set(auth(token)).send({ orderId: order._id, reason: 'Damaged packaging' });
    expect(res.status).toBe(201);
    expect(res.body.returnRequest.status).toBe('pending');
  });

  it('rejects a return for an order that is not delivered', async () => {
    const { token } = await createUser();
    const p = await createProduct();
    await api().post('/api/cart/add').set(auth(token)).send({ productId: p._id, quantity: 1 });
    const addr = await api().post('/api/addresses').set(auth(token)).send({
      fullName: 'Sita', phone: '9876543210', addressLine1: '5 Park St', city: 'Delhi', state: 'Delhi', pincode: '110001',
    });
    const order = (await api().post('/api/orders').set(auth(token)).send({ addressId: addr.body.address._id, paymentMethod: 'cod' })).body.order;
    const res = await api().post('/api/returns').set(auth(token)).send({ orderId: order._id, reason: 'x' });
    expect(res.status).toBe(400);
  });

  it('prevents duplicate return requests', async () => {
    const { token } = await createUser();
    const { token: adminToken } = await createAdmin();
    const order = await deliveredOrder(token, adminToken);
    await api().post('/api/returns').set(auth(token)).send({ orderId: order._id, reason: 'first' });
    const res = await api().post('/api/returns').set(auth(token)).send({ orderId: order._id, reason: 'second' });
    expect(res.status).toBe(400);
  });

  it('does NOT leak another user\'s return request (IDOR regression)', async () => {
    const { token } = await createUser();
    const { token: adminToken } = await createAdmin();
    const order = await deliveredOrder(token, adminToken);
    await api().post('/api/returns').set(auth(token)).send({ orderId: order._id, reason: 'private reason' });

    const attacker = await createUser();
    const res = await api().get(`/api/returns/order/${order._id}`).set(auth(attacker.token));
    expect(res.status).toBe(200);
    expect(res.body.returnRequest).toBeNull();
  });

  it('lets the owner fetch their own return by order', async () => {
    const { token } = await createUser();
    const { token: adminToken } = await createAdmin();
    const order = await deliveredOrder(token, adminToken);
    await api().post('/api/returns').set(auth(token)).send({ orderId: order._id, reason: 'mine' });
    const res = await api().get(`/api/returns/order/${order._id}`).set(auth(token));
    expect(res.body.returnRequest).not.toBeNull();
    expect(res.body.returnRequest.reason).toBe('mine');
  });

  describe('restock on completion', () => {
    it('adds the returned quantity back to product stock when completed', async () => {
      const { token } = await createUser();
      const { token: adminToken } = await createAdmin();
      const p = await createProduct({ price: 500, stock: 20 });
      const order = await deliveredOrderWith(token, adminToken, [{ product: p, quantity: 3 }]);
      // 20 - 3 sold = 17 in stock before the return completes
      expect((await Product.findById(p._id)).stock).toBe(17);

      const created = await api().post('/api/returns').set(auth(token)).send({ orderId: order._id, reason: 'defective' });
      await api().put(`/api/returns/${created.body.returnRequest._id}/status`).set(auth(adminToken)).send({ status: 'approved' });
      const done = await api().put(`/api/returns/${created.body.returnRequest._id}/status`).set(auth(adminToken)).send({ status: 'completed' });

      expect(done.status).toBe(200);
      expect(done.body.restocked).toHaveLength(1);
      // 17 + 3 returned = 20 back in stock
      expect((await Product.findById(p._id)).stock).toBe(20);
    });

    it('restocks every product in a multi-product order', async () => {
      const { token } = await createUser();
      const { token: adminToken } = await createAdmin();
      const p1 = await createProduct({ price: 300, stock: 50 });
      const p2 = await createProduct({ price: 700, stock: 30 });
      const order = await deliveredOrderWith(token, adminToken, [
        { product: p1, quantity: 2 },
        { product: p2, quantity: 4 },
      ]);
      expect((await Product.findById(p1._id)).stock).toBe(48);
      expect((await Product.findById(p2._id)).stock).toBe(26);

      const created = await api().post('/api/returns').set(auth(token)).send({ orderId: order._id, reason: 'wrong items' });
      await api().put(`/api/returns/${created.body.returnRequest._id}/status`).set(auth(adminToken)).send({ status: 'approved' });
      const done = await api().put(`/api/returns/${created.body.returnRequest._id}/status`).set(auth(adminToken)).send({ status: 'completed' });

      expect(done.body.restocked).toHaveLength(2);
      expect((await Product.findById(p1._id)).stock).toBe(50);
      expect((await Product.findById(p2._id)).stock).toBe(30);
    });

    it('does NOT restock while only approved (not yet received)', async () => {
      const { token } = await createUser();
      const { token: adminToken } = await createAdmin();
      const p = await createProduct({ price: 500, stock: 20 });
      const order = await deliveredOrderWith(token, adminToken, [{ product: p, quantity: 2 }]);
      const created = await api().post('/api/returns').set(auth(token)).send({ orderId: order._id, reason: 'x' });
      await api().put(`/api/returns/${created.body.returnRequest._id}/status`).set(auth(adminToken)).send({ status: 'approved' });
      // Still 18 (2 sold), not restocked yet
      expect((await Product.findById(p._id)).stock).toBe(18);
    });

    it('does not double-restock if completed is submitted twice', async () => {
      const { token } = await createUser();
      const { token: adminToken } = await createAdmin();
      const p = await createProduct({ price: 500, stock: 20 });
      const order = await deliveredOrderWith(token, adminToken, [{ product: p, quantity: 5 }]);
      const created = await api().post('/api/returns').set(auth(token)).send({ orderId: order._id, reason: 'x' });
      await api().put(`/api/returns/${created.body.returnRequest._id}/status`).set(auth(adminToken)).send({ status: 'approved' });
      await api().put(`/api/returns/${created.body.returnRequest._id}/status`).set(auth(adminToken)).send({ status: 'completed' });
      const second = await api().put(`/api/returns/${created.body.returnRequest._id}/status`).set(auth(adminToken)).send({ status: 'completed' });
      expect(second.body.restocked).toHaveLength(0); // no second restock
      expect((await Product.findById(p._id)).stock).toBe(20); // 15 + 5, once
    });
  });

  it('lets an admin approve a return', async () => {
    const { token } = await createUser();
    const { token: adminToken } = await createAdmin();
    const order = await deliveredOrder(token, adminToken);
    const created = await api().post('/api/returns').set(auth(token)).send({ orderId: order._id, reason: 'faulty' });
    const res = await api().put(`/api/returns/${created.body.returnRequest._id}/status`).set(auth(adminToken))
      .send({ status: 'approved', adminNotes: 'Refund initiated' });
    expect(res.status).toBe(200);
    expect(res.body.returnRequest.status).toBe('approved');
  });
});
