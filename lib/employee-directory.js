'use strict';

const { normalizedEmail } = require('./google-drive');
const { formatEmployeeCode } = require('./employee-id');

function employeeDirectory(employees, users) {
  const usersByEmail = new Map();
  for (const user of users) {
    const email = normalizedEmail(user.email);
    if (email && !usersByEmail.has(email)) usersByEmail.set(email, user);
  }

  return employees.map(employee => {
    const email = normalizedEmail(employee.email);
    const account = email ? usersByEmail.get(email) : null;
    const { _docId, ...record } = employee;
    return {
      ...record,
      employee_code: formatEmployeeCode(employee.id),
      login_status: !account
        ? 'missing'
        : account.role !== 'employee'
          ? 'conflict'
          : account.active === true || Number(account.active) === 1
            ? 'enabled'
            : 'disabled'
    };
  });
}

module.exports = { employeeDirectory };
