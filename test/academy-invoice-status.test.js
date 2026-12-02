const test = require('node:test');
const assert = require('node:assert/strict');
const { getAcademyInvoiceStatus } = require('../lib/academy-invoice-status');

test('unpaid invoices are overdue on their due date, but not before it', () => {
  const today = '2026-12-02';
  assert.equal(getAcademyInvoiceStatus({ paid: false, due_date: '2026-12-01' }, today), 'overdue');
  assert.equal(getAcademyInvoiceStatus({ paid: false, due_date: today }, today), 'overdue');
  assert.equal(getAcademyInvoiceStatus({ paid: false, due_date: '2026-12-03' }, today), 'unpaid');
});

test('paid invoices and invoices without valid due dates do not show as overdue', () => {
  const today = '2026-12-02';
  assert.equal(getAcademyInvoiceStatus({ paid: true, due_date: '2026-12-01' }, today), 'paid');
  assert.equal(getAcademyInvoiceStatus({ paid: false, due_date: null }, today), 'unpaid');
  assert.equal(getAcademyInvoiceStatus({ paid: false, due_date: 'not-a-date' }, today), 'unpaid');
  assert.equal(getAcademyInvoiceStatus({ paid: false, due_date: '2026-02-31' }, today), 'unpaid');
});
