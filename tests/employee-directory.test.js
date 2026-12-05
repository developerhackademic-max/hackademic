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
    { id: 1, name: 'Employee', email: ' Worker@Example.test ', employee_code: 'EMP/HACK/2806-001', login_status: 'enabled' },
    { id: 2, name: 'No email', email: null, employee_code: 'EMP/HACK/2806-002', login_status: 'missing' }
  ]);
});

test('employee email used by another role is reported as a conflict', () => {
  const [item] = employeeDirectory(
    [{ id: 3, email: 'admin@example.test', _docId: '3' }],
    [{ email: 'admin@example.test', role: 'admin', active: true }]
  );

  assert.equal(item.login_status, 'conflict');
});

test('employee directory gives existing and future employee records formatted IDs', () => {
  const items = employeeDirectory(
    [{ id: 1000, email: 'future@example.test' }],
    []
  );

  assert.equal(items[0].employee_code, 'EMP/HACK/2806-1000');
});

test('inactive employee accounts are shown as disabled logins', () => {
  const [item] = employeeDirectory(
    [{ id: 4, email: 'disabled@example.test' }],
    [{ email: 'disabled@example.test', role: 'employee', active: 0 }]
  );

  assert.equal(item.login_status, 'disabled');
});
