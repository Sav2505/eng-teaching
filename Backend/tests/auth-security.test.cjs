const assert = require('node:assert/strict');
const test = require('node:test');
const { hashPassword, verifyPassword } = require('../src/auth/password.ts');
const { requireRole } = require('../src/auth/middleware.ts');

function createResponse() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('password hashes verify without storing the original password', async () => {
  const password = 'correct horse battery staple';
  const passwordHash = await hashPassword(password);
  assert.notEqual(passwordHash, password);
  assert.match(passwordHash, /^scrypt\$/);
  assert.equal(await verifyPassword(password, passwordHash), true);
  assert.equal(await verifyPassword('wrong password', passwordHash), false);
});

test('Admin-only middleware rejects a regular user and permits an Admin', () => {
  const guard = requireRole('ADMIN');
  const deniedResponse = createResponse();
  let deniedNextCalled = false;
  guard({ user: { id: 'user-id', role: 'USER' } }, deniedResponse, () => { deniedNextCalled = true; });
  assert.equal(deniedResponse.statusCode, 403);
  assert.equal(deniedNextCalled, false);

  const allowedResponse = createResponse();
  let allowedNextCalled = false;
  guard({ user: { id: 'admin-id', role: 'ADMIN' } }, allowedResponse, () => { allowedNextCalled = true; });
  assert.equal(allowedNextCalled, true);
});
