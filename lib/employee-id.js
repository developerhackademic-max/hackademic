'use strict';

const EMPLOYEE_ID_PREFIX = 'EMP/HACK/2806-';

function formatEmployeeCode(id) {
  const numericId = Number(id);
  if (!Number.isSafeInteger(numericId) || numericId < 1) {
    throw new TypeError('Employee ID must be a positive safe integer');
  }
  return `${EMPLOYEE_ID_PREFIX}${String(numericId).padStart(3, '0')}`;
}

function parseEmployeeId(value) {
  const employeeId = String(value || '').trim();
  const match = employeeId.match(/^EMP\/HACK\/2806-(\d+)$/i)
    || employeeId.match(/^(?:EMP-)?([1-9]\d*)$/i);
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

module.exports = { formatEmployeeCode, parseEmployeeId };
