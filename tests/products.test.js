const { api, auth, createUser, createAdmin, createCategory, createProduct } = require('./helpers');

describe('Products', () => {
  it('lists active products with pagination', async () => {
    const cat = await createCategory();
    await createProduct({ category: cat._id });
    await createProduct({ category: cat._id });
    const res = await api().get('/api/products');
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(2);
    expect(res.body.pagination.total).toBe(2);
  });

  it('hides soft-deleted (inactive) products', async () => {
    await createProduct({ isActive: false });
    const res = await api().get('/api/products');
    expect(res.body.data.length).toBe(0);
  });

  it('filters by category', async () => {
    const catA = await createCategory({ name: 'Herbs', slug: 'herbs' });
    const catB = await createCategory({ name: 'Oils', slug: 'oils' });
    await createProduct({ category: catA._id });
    await createProduct({ category: catB._id });
    const res = await api().get(`/api/products?category=${catA._id}`);
    expect(res.body.data.length).toBe(1);
  });

  it('returns only featured products when featured=true', async () => {
    await createProduct({ featured: true });
    await createProduct({ featured: false });
    const res = await api().get('/api/products?featured=true');
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].featured).toBe(true);
  });

  it('fetches a single product by id', async () => {
    const p = await createProduct();
    const res = await api().get(`/api/products/${p._id}`);
    expect(res.status).toBe(200);
    expect(res.body.product.name).toBe(p.name);
  });

  it('404s for a missing product', async () => {
    const res = await api().get('/api/products/64b7f0c2f1a2c3d4e5f60718');
    expect(res.status).toBe(404);
  });

  describe('admin CRUD', () => {
    it('lets an admin create a product', async () => {
      const { token } = await createAdmin();
      const cat = await createCategory();
      const res = await api().post('/api/products').set(auth(token)).send({
        name: 'Triphala Churna', description: 'Digestive support', price: 300,
        category: cat._id, stock: 50,
        manufacturer: { name: 'Anushrut Labs' }, batchNumber: 'B900',
        expiryDate: new Date(Date.now() + 3e10), manufacturingDate: new Date(),
        dosageInstructions: '1 tsp at night',
      });
      expect(res.status).toBe(201);
      expect(res.body.product.slug).toContain('triphala-churna');
    });

    it('blocks a normal user from creating a product', async () => {
      const { token } = await createUser();
      const res = await api().post('/api/products').set(auth(token)).send({ name: 'x' });
      expect(res.status).toBe(403);
    });

    it('soft-deletes a product and decrements category count only once', async () => {
      const { token } = await createAdmin();
      const cat = await createCategory({ productCount: 1 });
      const p = await createProduct({ category: cat._id });
      // set category count to 1 to reflect this product
      const Category = require('../models/Category');
      await Category.findByIdAndUpdate(cat._id, { productCount: 1 });

      await api().delete(`/api/products/${p._id}`).set(auth(token));
      let updated = await Category.findById(cat._id);
      expect(updated.productCount).toBe(0);

      // Deleting again must NOT push the count negative
      await api().delete(`/api/products/${p._id}`).set(auth(token));
      updated = await Category.findById(cat._id);
      expect(updated.productCount).toBe(0);
    });
  });
});
