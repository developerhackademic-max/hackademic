'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const {
  createSessionFromIdToken,
  findUserSnapshot,
  readJson,
  requestPasswordReset,
  signIn
} = require('../lib/firebase-runtime');

test('JSON body limits apply to parsed and streamed request bodies', async () => {
  assert.deepEqual(await readJson({ body: { ok: true } }, 20), { ok: true });
  await assert.rejects(readJson({ body: { value: 'too large' } }, 5), {
    status: 413,
    message: 'Request too large'
  });

  await assert.rejects(readJson(Readable.from([Buffer.from('{"value":"too large"}')]), 5), {
    status: 413,
    message: 'Request too large'
  });
});

test('employee sign-in refuses non-employee profiles before creating a session', async t => {
  const originalKey = process.env.FIREBASE_WEB_API_KEY;
  const originalFetch = global.fetch;
  t.after(() => {
    if (originalKey === undefined) delete process.env.FIREBASE_WEB_API_KEY;
    else process.env.FIREBASE_WEB_API_KEY = originalKey;
    global.fetch = originalFetch;
  });
  process.env.FIREBASE_WEB_API_KEY = 'test-api-key';
  global.fetch = async () => new Response(JSON.stringify({ idToken: 'test-id-token' }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });

  let sessionCreated = false;
  const auth = {
    verifyIdToken: async () => ({ uid: 'user-uid', legacyUserId: 12 }),
    createSessionCookie: async () => { sessionCreated = true; return 'session-cookie'; }
  };
  const firestore = {
    collection(name) {
      assert.equal(name, 'users');
      return {
        doc(id) {
          assert.equal(id, '12');
          return {
            get: async () => ({
              exists: true,
              id: '12',
              data: () => ({
                id: 12, auth_uid: 'user-uid', active: true,
                email: 'admin@example.test', name: 'Admin', role: 'admin'
              })
            })
          };
        }
      };
    }
  };

  await assert.rejects(
    signIn({ headers: {} }, {}, auth, firestore, {
      email: 'admin@example.test',
      password: 'a-valid-password'
    }, 'employee'),
    { status: 401, message: 'Invalid employee ID or password' }
  );
  assert.equal(sessionCreated, false);
});

test('profile lookup falls back to auth UID when the legacy ID claim points elsewhere', async () => {
  const claimedProfile = {
    exists: true,
    data: () => ({ id: 12, auth_uid: 'another-auth-uid' })
  };
  const matchingProfile = {
    exists: true,
    data: () => ({ id: 746684, auth_uid: 'director-auth-uid' })
  };
  let queriedUid;

  const firestore = {
    collection(name) {
      assert.equal(name, 'users');
      return {
        doc(id) {
          assert.equal(id, '12');
          return { get: async () => claimedProfile };
        },
        where(field, operator, value) {
          assert.equal(field, 'auth_uid');
          assert.equal(operator, '==');
          queriedUid = value;
          return {
            limit: count => {
              assert.equal(count, 1);
              return { get: async () => ({ docs: [matchingProfile] }) };
            }
          };
        }
      };
    }
  };

  const snapshot = await findUserSnapshot(firestore, 'director-auth-uid', 12);

  assert.equal(queriedUid, 'director-auth-uid');
  assert.equal(snapshot, matchingProfile);
});

test('panel session creation enforces the requested admin or manager role', async () => {
  function fixture(role) {
    let sessionCreated = false;
    const response = {
      headers: {},
      getHeader(name) { return this.headers[name]; },
      setHeader(name, value) { this.headers[name] = value; }
    };
    const auth = {
      verifyIdToken: async () => ({ uid: 'panel-user', legacyUserId: 7 }),
      createSessionCookie: async () => {
        sessionCreated = true;
        return 'panel-session';
      }
    };
    const firestore = {
      collection(name) {
        assert.equal(name, 'users');
        return {
          doc(id) {
            assert.equal(id, '7');
            return {
              get: async () => ({
                exists: true,
                id: '7',
                data: () => ({
                  id: 7,
                  auth_uid: 'panel-user',
                  active: true,
                  email: 'panel@example.test',
                  name: 'Panel User',
                  role
                })
              })
            };
          }
        };
      }
    };
    return { response, auth, firestore, sessionCreated: () => sessionCreated };
  }

  const admin = fixture('admin');
  await assert.rejects(
    createSessionFromIdToken(admin.response, admin.auth, admin.firestore, {
      idToken: 'valid-token',
      expectedRole: 'hr'
    }),
    { status: 403, message: 'This account does not have access to the selected workspace' }
  );
  assert.equal(admin.sessionCreated(), false);

  const manager = fixture('hr');
  const session = await createSessionFromIdToken(manager.response, manager.auth, manager.firestore, {
    idToken: 'valid-token',
    expectedRole: 'hr'
  });
  assert.equal(session.user.role, 'hr');
  assert.equal(manager.sessionCreated(), true);
});

test('emulator password resets return a local reset link', async t => {
  const env = {
    FIREBASE_WEB_API_KEY: process.env.FIREBASE_WEB_API_KEY,
    FIREBASE_AUTH_EMULATOR_HOST: process.env.FIREBASE_AUTH_EMULATOR_HOST,
    PUBLIC_APP_ORIGIN: process.env.PUBLIC_APP_ORIGIN
  };
  const originalFetch = global.fetch;
  t.after(() => {
    for (const [key, value] of Object.entries(env)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    global.fetch = originalFetch;
  });

  process.env.FIREBASE_WEB_API_KEY = 'fake-api-key';
  process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
  process.env.PUBLIC_APP_ORIGIN = 'http://127.0.0.1:3000';
  global.fetch = async () => new Response(JSON.stringify({ oobCode: 'local-reset-code' }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });

  const result = await requestPasswordReset({}, { email: 'admin@example.test' });

  assert.equal(
    result.resetUrl,
    'http://127.0.0.1:3000/reset-password.html?mode=resetPassword&oobCode=local-reset-code'
  );

  delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const productionResult = await requestPasswordReset({}, { email: 'admin@example.test' });
  assert.equal(productionResult.resetUrl, undefined);
});
