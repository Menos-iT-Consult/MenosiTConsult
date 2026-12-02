function getAcademyInvoiceStatus(invoice, today = new Date().toISOString().slice(0, 10)) {
  if (invoice.paid) return 'paid';
  const dueDate = invoice.due_date instanceof Date
    ? invoice.due_date.toISOString().slice(0, 10)
    : String(invoice.due_date || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return 'unpaid';
  const parsed = new Date(`${dueDate}T00:00:00.000Z`);
  const valid = !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === dueDate;
  return valid && dueDate <= today ? 'overdue' : 'unpaid';
}

module.exports = { getAcademyInvoiceStatus };
