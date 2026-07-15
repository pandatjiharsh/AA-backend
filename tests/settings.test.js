const { api, auth, createUser, createAdmin } = require('./helpers');

describe('Settings (payment config)', () => {
  it('lets an admin upsert the merchant UPI settings', async () => {
    const { token } = await createAdmin();
    const res = await api().put('/api/settings/merchant_upi_id').set(auth(token))
      .send({ value: '9871596359@ptsbi', description: 'Merchant UPI ID' });
    expect(res.status).toBe(200);
    expect(res.body.setting.value).toBe('9871596359@ptsbi');
  });

  it('exposes a setting publicly (checkout needs it before login on some flows)', async () => {
    const { token } = await createAdmin();
    await api().put('/api/settings/merchant_name').set(auth(token)).send({ value: 'Anushrut Ayurveda' });
    const res = await api().get('/api/settings/merchant_name');
    expect(res.status).toBe(200);
    expect(res.body.setting.value).toBe('Anushrut Ayurveda');
  });

  it('blocks a normal user from writing settings', async () => {
    const { token } = await createUser();
    const res = await api().put('/api/settings/merchant_upi_id').set(auth(token)).send({ value: 'hacker@upi' });
    expect(res.status).toBe(403);
  });

  it('404s for an unknown setting key', async () => {
    const res = await api().get('/api/settings/does_not_exist');
    expect(res.status).toBe(404);
  });
});
