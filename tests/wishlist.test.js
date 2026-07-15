const { api, auth, createUser, createProduct } = require('./helpers');

describe('Wishlist', () => {
  it('adds a product to the wishlist', async () => {
    const { token } = await createUser();
    const p = await createProduct();
    const res = await api().post('/api/wishlist').set(auth(token)).send({ productId: p._id });
    expect(res.status).toBe(200);
    const list = await api().get('/api/wishlist').set(auth(token));
    expect(list.body.wishlist).toHaveLength(1);
    expect(String(list.body.wishlist[0]._id)).toBe(String(p._id));
  });

  it('rejects adding the same product twice', async () => {
    const { token } = await createUser();
    const p = await createProduct();
    await api().post('/api/wishlist').set(auth(token)).send({ productId: p._id });
    const res = await api().post('/api/wishlist').set(auth(token)).send({ productId: p._id });
    expect(res.status).toBe(400);
  });

  it('removes a product from the wishlist', async () => {
    const { token } = await createUser();
    const p = await createProduct();
    await api().post('/api/wishlist').set(auth(token)).send({ productId: p._id });
    await api().delete(`/api/wishlist/${p._id}`).set(auth(token));
    const list = await api().get('/api/wishlist').set(auth(token));
    expect(list.body.wishlist).toHaveLength(0);
  });
});
