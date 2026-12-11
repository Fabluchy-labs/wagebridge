export function validateEmployee(employee) {
  const errors = {};
  const name = String(employee.name ?? "").trim();
  const email = String(employee.email ?? "").trim();
  const role = String(employee.role ?? "").trim();
  const salary = Number(employee.salary);

  if (!name) errors.name = "Enter the employee's full name.";
  else if (name.length > 80) errors.name = "Name must be 80 characters or fewer.";

  if (!email) errors.email = "Enter an email address.";
  else if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (!role) errors.role = "Enter the employee's job title.";
  else if (role.length > 80) errors.role = "Job title must be 80 characters or fewer.";

  if (!Number.isFinite(salary) || salary <= 0) {
    errors.salary = "Salary must be a number greater than zero.";
  } else if (salary > 100000000000) {
    errors.salary = "Salary exceeds the allowed maximum.";
  }

  return errors;
}
