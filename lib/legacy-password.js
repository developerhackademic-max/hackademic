'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_DATABASE = path.join(__dirname, '..', 'data', 'hackademic-before-firebase-20261124.db');

function verifyPassword(password, salt, hash) {
  if (typeof password !== 'string' || typeof salt !== 'string' || typeof hash !== 'string') return false;
  if (!/^[a-f0-9]{32}$/i.test(salt) || !/^[a-f0-9]{128}$/i.test(hash)) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(actual, Buffer.from(hash, 'hex'));
}

function verifyLegacyPassword(email, password, databaseFile = DEFAULT_DATABASE) {
  if (!fs.existsSync(databaseFile)) throw new Error('Legacy authentication backup is missing.');
  const { DatabaseSync } = require('node:sqlite');
  const database = new DatabaseSync(databaseFile, { readOnly: true });
  try {
    const account = database.prepare(
      'SELECT id, password_hash, password_salt, active FROM users WHERE lower(email) = ? LIMIT 1'
    ).get(String(email || '').trim().toLowerCase());
    if (!account || Number(account.active) !== 1
      || !verifyPassword(String(password ?? ''), account.password_salt, account.password_hash)) {
      return null;
    }
    return { id: Number(account.id) };
  } finally {
    database.close();
  }
}

module.exports = { verifyLegacyPassword, verifyPassword };
