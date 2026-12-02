function academyInvoiceSnapshot(invoices) {
  return JSON.stringify(invoices.map((invoice) => [
    invoice.id,
    invoice.amount,
    invoice.paid,
    invoice.status,
    invoice.due_date,
    invoice.title,
  ]));
}

module.exports = { academyInvoiceSnapshot };
