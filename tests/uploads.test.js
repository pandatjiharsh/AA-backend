const { api, auth, createUser, createAdmin } = require('./helpers');
const fs = require('fs');
const path = require('path');

// A tiny valid 1x1 PNG
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

describe('Image uploads', () => {
  const created = [];
  afterAll(() => {
    // Clean any files this suite wrote
    for (const f of created) { try { fs.unlinkSync(f); } catch {} }
  });

  it('lets an admin upload multiple images', async () => {
    const { token } = await createAdmin();
    const res = await api().post('/api/uploads/images').set(auth(token))
      .attach('images', PNG, 'one.png')
      .attach('images', PNG, 'two.png');
    expect(res.status).toBe(201);
    expect(res.body.images).toHaveLength(2);
    for (const img of res.body.images) {
      expect(img.url).toMatch(/^\/uploads\//);
      created.push(path.join(__dirname, '..', img.url));
    }
  });

  it('blocks a normal user from uploading', async () => {
    const { token } = await createUser();
    const res = await api().post('/api/uploads/images').set(auth(token)).attach('images', PNG, 'x.png');
    expect(res.status).toBe(403);
  });

  it('rejects non-image files', async () => {
    const { token } = await createAdmin();
    const res = await api().post('/api/uploads/images').set(auth(token))
      .attach('images', Buffer.from('hello'), { filename: 'notes.txt', contentType: 'text/plain' });
    expect(res.status).toBe(400);
  });

  it('rejects a request with no files', async () => {
    const { token } = await createAdmin();
    const res = await api().post('/api/uploads/images').set(auth(token));
    expect(res.status).toBe(400);
  });
});
