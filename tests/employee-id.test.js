'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { formatEmployeeCode, parseEmployeeId } = require('../lib/employee-id');

test('employee codes use the fixed prefix and a minimum three-digit sequence', () => {
  assert.equal(formatEmployeeCode(1), 'EMP/HACK/2806-001');
  assert.equal(formatEmployeeCode(28), 'EMP/HACK/2806-028');
  assert.equal(formatEmployeeCode(1000), 'EMP/HACK/2806-1000');
});

test('employee login ID parser accepts the formatted ID and prior login formats', () => {
  assert.equal(parseEmployeeId(' EMP/HACK/2806-001 '), 1);
  assert.equal(parseEmployeeId('EMP-28'), 28);
  assert.equal(parseEmployeeId('28'), 28);
  assert.equal(parseEmployeeId('EMP/HACK/2807-001'), null);
  assert.equal(parseEmployeeId('EMP/HACK/2806-0'), null);
  assert.equal(parseEmployeeId('EMP/HACK/2806-9007199254740992'), null);
});
