const test = require('node:test');
const assert = require('node:assert/strict');
const { academyInvoiceSnapshot } = require('../lib/academy-invoice-snapshot');

test('session labels missing from the payment-history response do not trigger invoice refreshes', () => {
  const portalInvoices = [{
    id: 'invoice-1',
    amount: '750.00',
    paid: false,
    status: 'unpaid',
    due_date: '2026-12-30',
    title: 'Semester tuition',
    session_name: '2026 Semester 1',
  }];
  const paymentHistoryInvoices = [{
    id: 'invoice-1',
    amount: '750.00',
    paid: false,
    status: 'unpaid',
    due_date: '2026-12-30',
    title: 'Semester tuition',
  }];

  assert.equal(academyInvoiceSnapshot(portalInvoices), academyInvoiceSnapshot(paymentHistoryInvoices));
});

test('invoice payment state changes still request a portal refresh', () => {
  const unpaid = [{ id: 'invoice-1', amount: '750.00', paid: false, status: 'unpaid' }];
  const paid = [{ id: 'invoice-1', amount: '750.00', paid: true, status: 'paid' }];

  assert.notEqual(academyInvoiceSnapshot(unpaid), academyInvoiceSnapshot(paid));
});
