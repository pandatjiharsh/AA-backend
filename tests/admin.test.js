const { api, auth, createUser, createAdmin, createProduct } = require('./helpers');

describe('Admin', () => {
  it('returns dashboard stats for an admin', async () => {
    const { token } = await createAdmin();
    await createUser();
    await createProduct();
    const res = await api().get('/api/admin/dashboard').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.stats).toHaveProperty('totalUsers');
    expect(res.body.stats).toHaveProperty('totalProducts');
    expect(res.body.stats).toHaveProperty('totalRevenue');
    expect(Array.isArray(res.body.lowStockProducts)).toBe(true);
  });

  it('blocks a normal user from the dashboard', async () => {
    const { token } = await createUser();
    const res = await api().get('/api/admin/dashboard').set(auth(token));
    expect(res.status).toBe(403);
  });

  it('lists only customer accounts (not admins)', async () => {
    const { token } = await createAdmin();
    await createUser();
    await createUser();
    const res = await api().get('/api/admin/users').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data.every(u => u.role === 'user')).toBe(true);
    expect(res.body.data.length).toBe(2);
  });

  it('deactivates a user, which then blocks their login', async () => {
    const { token } = await createAdmin();
    const { user } = await createUser({ email: 'target@example.com', mobile: '9811111111' });
    const res = await api().put(`/api/admin/users/${user._id}/status`).set(auth(token)).send({ isActive: false });
    expect(res.status).toBe(200);
    expect(res.body.user.isActive).toBe(false);

    const login = await api().post('/api/auth/login').send({ identifier: 'target@example.com', password: 'password123' });
    expect(login.status).toBe(403);
  });

  it('reflects paid revenue in the dashboard total', async () => {
    const { token: adminToken } = await createAdmin();
    const { token } = await createUser();
    // Place a UPI order and mark it paid
    const p = await createProduct({ price: 500, stock: 10 });
    await api().post('/api/cart/add').set(auth(token)).send({ productId: p._id, quantity: 1 });
    const addr = await api().post('/api/addresses').set(auth(token)).send({
      fullName: 'A', phone: '9876543210', addressLine1: 'x', city: 'Delhi', state: 'Delhi', pincode: '110001',
    });
    const order = (await api().post('/api/orders').set(auth(token)).send({ addressId: addr.body.address._id, paymentMethod: 'upi' })).body.order;
    await api().put(`/api/orders/${order._id}/verify-payment`).set(auth(adminToken));

    const res = await api().get('/api/admin/dashboard').set(auth(adminToken));
    expect(res.body.stats.totalRevenue).toBe(order.totalAmount);
  });
});
