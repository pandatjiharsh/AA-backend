const { api } = require('./helpers');

describe('Smoke', () => {
  it('health endpoint responds', async () => {
    const res = await api().get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('OK');
  });
});
