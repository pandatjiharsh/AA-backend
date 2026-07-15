const { api, auth, createUser, createAdmin, createProduct } = require('./helpers');

describe('Cart', () => {
  it('adds an item and exposes the subtotal virtual', async () => {
    const { token } = await createUser();
    const p = await createProduct({ price: 500 });
    const res = await api().post('/api/cart/add').set(auth(token)).send({ productId: p._id, quantity: 2 });
    expect(res.status).toBe(200);
    expect(res.body.cart.items).toHaveLength(1);
    // The subtotal virtual must be serialized (regression test for toJSON virtuals)
    expect(res.body.cart.subtotal).toBe(1000);
  });

  it('rejects adding more than available stock', async () => {
    const { token } = await createUser();
    const p = await createProduct({ stock: 3 });
    const res = await api().post('/api/cart/add').set(auth(token)).send({ productId: p._id, quantity: 5 });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/stock/i);
  });

  it('uses discountPrice when present', async () => {
    const { token } = await createUser();
    const p = await createProduct({ price: 500, discountPrice: 400 });
    const res = await api().post('/api/cart/add').set(auth(token)).send({ productId: p._id, quantity: 1 });
    expect(res.body.cart.items[0].price).toBe(400);
  });

  it('re-syncs item price when the product price changes on update', async () => {
    const { token } = await createUser();
    const { token: adminToken } = await createAdmin();
    const p = await createProduct({ price: 500 });
    await api().post('/api/cart/add').set(auth(token)).send({ productId: p._id, quantity: 1 });

    await api().put(`/api/products/${p._id}`).set(auth(adminToken)).send({ price: 700 });
    const res = await api().put('/api/cart/update').set(auth(token)).send({ productId: p._id, quantity: 2 });
    expect(res.body.cart.items[0].price).toBe(700);
    expect(res.body.cart.subtotal).toBe(1400);
  });

  it('removes an item and returns populated items', async () => {
    const { token } = await createUser();
    const p = await createProduct();
    await api().post('/api/cart/add').set(auth(token)).send({ productId: p._id, quantity: 1 });
    const res = await api().delete(`/api/cart/item/${p._id}`).set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.cart.items).toHaveLength(0);
  });

  it('requires authentication', async () => {
    const res = await api().get('/api/cart');
    expect(res.status).toBe(401);
  });
});
