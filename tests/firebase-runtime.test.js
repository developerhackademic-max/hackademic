'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const { findUserSnapshot, readJson, signIn } = require('../lib/firebase-runtime');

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
