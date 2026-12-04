'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { migrateLegacyPassword } = require('../lib/firebase-runtime');
const { verifyLegacyPassword } = require('../lib/legacy-password');

function createLegacyDatabase(t, options = {}) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'hackademic-legacy-auth-'));
  const filename = path.join(directory, 'legacy.db');
  const database = new DatabaseSync(filename);
  database.exec(`CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    active INTEGER NOT NULL
  )`);
  const password = 'existing-local-password';
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  database.prepare(
    'INSERT INTO users (id, email, password_hash, password_salt, active) VALUES (?, ?, ?, ?, ?)'
  ).run(41, 'admin@example.test', hash, salt, options.active ?? 1);
  database.close();
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return { filename, password };
}

const localEmulator = {
  FIREBASE_PROJECT_ID: 'demo-hackademic-test',
  FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
  FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080'
};

test('legacy password verification is case-insensitive and rejects invalid credentials', t => {
  const legacy = createLegacyDatabase(t);

  assert.deepEqual(
    verifyLegacyPassword('ADMIN@EXAMPLE.TEST', legacy.password, legacy.filename),
    { id: 41 }
  );
  assert.equal(verifyLegacyPassword('admin@example.test', 'wrong-password', legacy.filename), null);
});

test('inactive legacy accounts cannot be migrated', t => {
  const legacy = createLegacyDatabase(t, { active: 0 });

  assert.equal(
    verifyLegacyPassword('admin@example.test', legacy.password, legacy.filename),
    null
  );
});

test('valid legacy credentials set the same password only on the linked emulator account', async t => {
  const legacy = createLegacyDatabase(t);
  let updatedAccount;
  const auth = {
    getUserByEmail: async email => ({ uid: 'ha-41', email, disabled: false }),
    updateUser: async (uid, values) => { updatedAccount = { uid, ...values }; }
  };
  const firestore = {
    collection: name => {
      assert.equal(name, 'users');
      return {
        doc: id => {
          assert.equal(id, '41');
          return {
            get: async () => ({
              exists: true,
              data: () => ({
                id: 41,
                email: 'admin@example.test',
                auth_uid: 'ha-41',
                active: true
              })
            })
          };
        }
      };
    }
  };

  const migrated = await migrateLegacyPassword(
    auth, firestore, 'ADMIN@EXAMPLE.TEST', legacy.password,
    { env: localEmulator, databaseFile: legacy.filename }
  );

  assert.equal(migrated, true);
  assert.deepEqual(updatedAccount, { uid: 'ha-41', password: legacy.password });
});

test('legacy password migration is disabled outside local demo emulators', async () => {
  await assert.rejects(
    migrateLegacyPassword({}, {}, 'admin@example.test', 'password', {
      env: {
        FIREBASE_PROJECT_ID: 'production-project',
        FIREBASE_AUTH_EMULATOR_HOST: 'auth.example.test:9099',
        FIRESTORE_EMULATOR_HOST: 'firestore.example.test:8080'
      }
    }),
    { status: 404 }
  );
});
