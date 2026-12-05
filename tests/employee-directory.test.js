'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { employeeDirectory } = require('../lib/employee-directory');

test('employee directory tolerates missing emails and matches normalized addresses', () => {
  const items = employeeDirectory(
    [
      { id: 1, name: 'Employee', email: ' Worker@Example.test ', _docId: '1' },
      { id: 2, name: 'No email', email: null, _docId: '2' }
    ],
    [
      { email: 'worker@example.test', role: 'employee', active: true },
      { email: null, role: 'admin', active: true }
    ]
  );

  assert.deepEqual(items, [
    { id: 1, name: 'Employee', email: ' Worker@Example.test ', login_status: 'enabled' },
    { id: 2, name: 'No email', email: null, login_status: 'missing' }
  ]);
});

test('employee email used by another role is reported as a conflict', () => {
  const [item] = employeeDirectory(
    [{ id: 3, email: 'admin@example.test', _docId: '3' }],
    [{ email: 'admin@example.test', role: 'admin', active: true }]
  );

  assert.equal(item.login_status, 'conflict');
});

test('inactive employee accounts are shown as disabled logins', () => {
  const [item] = employeeDirectory(
    [{ id: 4, email: 'disabled@example.test' }],
    [{ email: 'disabled@example.test', role: 'employee', active: 0 }]
  );

  assert.equal(item.login_status, 'disabled');
});
