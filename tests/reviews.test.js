const { api, auth, createUser, createAdmin, createProduct } = require('./helpers');
const Product = require('../models/Product');

describe('Reviews', () => {
  it('creates a review pending approval and keeps ratings at 0 until approved', async () => {
    const { token } = await createUser();
    const p = await createProduct();
    const res = await api().post('/api/reviews').set(auth(token)).send({ productId: p._id, rating: 5, title: 'Great', comment: 'Excellent product' });
    expect(res.status).toBe(201);
    expect(res.body.review.isApproved).toBe(false);
    const fresh = await Product.findById(p._id);
    expect(fresh.ratings.count).toBe(0);
  });

  it('recomputes product ratings when a review is approved and again when deleted', async () => {
    const { token, user } = await createUser();
    const { token: adminToken } = await createAdmin();
    const p = await createProduct();
    const created = await api().post('/api/reviews').set(auth(token)).send({ productId: p._id, rating: 4, comment: 'Good' });
    const reviewId = created.body.review._id;

    // Approve → ratings reflect the review
    await api().put(`/api/reviews/${reviewId}/approve`).set(auth(adminToken)).send({ isApproved: true });
    let fresh = await Product.findById(p._id);
    expect(fresh.ratings.count).toBe(1);
    expect(fresh.ratings.average).toBe(4);

    // Delete → ratings roll back (regression test for the deleteOne hook)
    await api().delete(`/api/reviews/${reviewId}`).set(auth(token));
    fresh = await Product.findById(p._id);
    expect(fresh.ratings.count).toBe(0);
    expect(fresh.ratings.average).toBe(0);
  });

  it('averages multiple approved reviews', async () => {
    const a = await createUser();
    const b = await createUser();
    const { token: adminToken } = await createAdmin();
    const p = await createProduct();
    const r1 = await api().post('/api/reviews').set(auth(a.token)).send({ productId: p._id, rating: 5, comment: 'Five' });
    const r2 = await api().post('/api/reviews').set(auth(b.token)).send({ productId: p._id, rating: 3, comment: 'Three' });
    await api().put(`/api/reviews/${r1.body.review._id}/approve`).set(auth(adminToken)).send({ isApproved: true });
    await api().put(`/api/reviews/${r2.body.review._id}/approve`).set(auth(adminToken)).send({ isApproved: true });
    const fresh = await Product.findById(p._id);
    expect(fresh.ratings.count).toBe(2);
    expect(fresh.ratings.average).toBe(4);
  });

  it('prevents a user from reviewing the same product twice', async () => {
    const { token } = await createUser();
    const p = await createProduct();
    await api().post('/api/reviews').set(auth(token)).send({ productId: p._id, rating: 5, comment: 'One' });
    const res = await api().post('/api/reviews').set(auth(token)).send({ productId: p._id, rating: 4, comment: 'Two' });
    expect(res.status).toBe(400);
  });

  it('only returns approved reviews on the public product endpoint', async () => {
    const { token } = await createUser();
    const p = await createProduct();
    await api().post('/api/reviews').set(auth(token)).send({ productId: p._id, rating: 5, comment: 'Hidden until approved' });
    const res = await api().get(`/api/reviews/product/${p._id}`);
    expect(res.body.data).toHaveLength(0);
  });
});
