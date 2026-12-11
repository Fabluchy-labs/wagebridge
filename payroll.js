export function calculatePayroll(employees) {
  return employees
    .filter(employee => employee.active !== false)
    .reduce((total, employee) => total + Math.max(0, Number(employee.salary) || 0), 0);
}

export function formatNaira(amount) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2
  }).format(Number(amount) || 0);
}


export function toCsv(rows) {
  return rows.map(row => row.map(value => {
    const text = String(value ?? "");
    return '"' + text.replace(/"/g, '""') + '"';
  }).join(",")).join("\n");
}
