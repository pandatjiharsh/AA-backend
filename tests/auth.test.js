const { api, auth, createUser } = require('./helpers');
const otpService = require('../services/otpService');

describe('Auth', () => {
  const validUser = { name: 'Ramesh Kumar', email: 'ramesh@example.com', mobile: '9876543210', password: 'secret123' };

  describe('register', () => {
    it('registers a new user and returns a token', async () => {
      const res = await api().post('/api/auth/register').send(validUser);
      expect(res.status).toBe(201);
      expect(res.body.token).toBeTruthy();
      expect(res.body.user.email).toBe('ramesh@example.com');
      expect(res.body.user).not.toHaveProperty('password');
    });

    it('rejects duplicate email', async () => {
      await api().post('/api/auth/register').send(validUser);
      const res = await api().post('/api/auth/register').send({ ...validUser, mobile: '9876500000' });
      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/already registered/i);
    });

    it('rejects invalid mobile', async () => {
      const res = await api().post('/api/auth/register').send({ ...validUser, mobile: '12345' });
      expect(res.status).toBe(400);
    });

    it('rejects short password', async () => {
      const res = await api().post('/api/auth/register').send({ ...validUser, password: '123' });
      expect(res.status).toBe(400);
    });
  });

  describe('login', () => {
    beforeEach(async () => { await api().post('/api/auth/register').send(validUser); });

    it('logs in with correct email + password', async () => {
      const res = await api().post('/api/auth/login').send({ identifier: validUser.email, password: validUser.password });
      expect(res.status).toBe(200);
      expect(res.body.token).toBeTruthy();
    });

    it('logs in with mobile as identifier', async () => {
      const res = await api().post('/api/auth/login').send({ identifier: validUser.mobile, password: validUser.password });
      expect(res.status).toBe(200);
    });

    it('rejects wrong password with 401 (no crash / no redirect loop)', async () => {
      const res = await api().post('/api/auth/login').send({ identifier: validUser.email, password: 'wrongpass' });
      expect(res.status).toBe(401);
      expect(res.body.message).toMatch(/invalid credentials/i);
    });

    it('rejects unknown account with 401', async () => {
      const res = await api().post('/api/auth/login').send({ identifier: 'nobody@example.com', password: 'whatever' });
      expect(res.status).toBe(401);
    });

    it('blocks a deactivated account', async () => {
      const { user } = await createUser({ email: 'blocked@example.com', mobile: '9812345678', isActive: false });
      const res = await api().post('/api/auth/login').send({ identifier: user.email, password: 'password123' });
      expect(res.status).toBe(403);
    });
  });

  describe('me', () => {
    it('returns the profile with a valid token', async () => {
      const { token } = await createUser();
      const res = await api().get('/api/auth/me').set(auth(token));
      expect(res.status).toBe(200);
      expect(res.body.user).toBeTruthy();
    });

    it('rejects without a token', async () => {
      const res = await api().get('/api/auth/me');
      expect(res.status).toBe(401);
    });

    it('rejects a garbage token', async () => {
      const res = await api().get('/api/auth/me').set({ Authorization: 'Bearer not.a.jwt' });
      expect(res.status).toBe(401);
    });
  });

  describe('password reset via OTP', () => {
    it('resets the password with a valid OTP', async () => {
      const { user } = await createUser({ email: 'reset@example.com', mobile: '9800000001' });
      // Seed an OTP through the real service (returns the plaintext code)
      const otp = await otpService.sendOTP(user.email, 'reset');
      const res = await api().post('/api/auth/reset-password').send({ identifier: user.email, otp, newPassword: 'brandnew123' });
      expect(res.status).toBe(200);
      // New password now works
      const login = await api().post('/api/auth/login').send({ identifier: user.email, password: 'brandnew123' });
      expect(login.status).toBe(200);
    });

    it('rejects a wrong OTP', async () => {
      const { user } = await createUser({ email: 'reset2@example.com', mobile: '9800000002' });
      await otpService.sendOTP(user.email, 'reset');
      const res = await api().post('/api/auth/reset-password').send({ identifier: user.email, otp: '000000', newPassword: 'brandnew123' });
      expect(res.status).toBe(400);
    });
  });

  describe('change password', () => {
    it('changes password when current password is correct', async () => {
      const { token, user, password } = await createUser();
      const res = await api().put('/api/auth/change-password').set(auth(token)).send({ currentPassword: password, newPassword: 'newsecret123' });
      expect(res.status).toBe(200);
      const login = await api().post('/api/auth/login').send({ identifier: user.email, password: 'newsecret123' });
      expect(login.status).toBe(200);
    });

    it('rejects a wrong current password', async () => {
      const { token } = await createUser();
      const res = await api().put('/api/auth/change-password').set(auth(token)).send({ currentPassword: 'nope', newPassword: 'newsecret123' });
      expect(res.status).toBe(400);
    });
  });
});
