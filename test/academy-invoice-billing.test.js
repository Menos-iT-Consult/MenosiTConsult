const test = require('node:test');
const assert = require('node:assert/strict');
const {
  dateAfterDays,
  issueStudentSessionTuitionInvoice,
  issueSessionTuitionInvoices,
} = require('../lib/academy-invoice-billing');

const student = {
  id: 'student-1',
  programId: 'program-1',
  firstName: 'Amina',
  lastName: 'Mensah',
};
const session = { id: 'session-1', name: '2026 Semester 1', is_current: true };

test('automatic tuition invoice uses the post-scholarship amount and a 30-day due date', async () => {
  let invoiceInput;
  let notified = false;
  const academy = {
    getProgram: async () => ({ feeStructure: { feePerSemester: 1000 } }),
    getStudentScholarship: async () => ({ discountType: 'percentage', discountValue: 25 }),
    createAutomaticTuitionInvoice: async (input) => {
      invoiceInput = input;
      return {
        created: true,
        invoice: { id: 'invoice-1', due_date: input.dueDate },
      };
    },
  };
  const now = new Date('2026-01-31T23:30:00.000Z');

  const result = await issueStudentSessionTuitionInvoice(
    academy,
    student,
    session,
    'admin-1',
    async () => { notified = true; },
    now
  );

  assert.equal(result.status, 'created');
  assert.equal(invoiceInput.amount, 750);
  assert.equal(invoiceInput.title, '2026 Semester 1 tuition');
  assert.equal(invoiceInput.createdBy, 'admin-1');
  assert.equal(invoiceInput.dueDate, '2026-03-02');
  assert.equal(invoiceInput.dueDate, dateAfterDays(now, 30));
  assert.equal(notified, true);
});

test('automatic tuition invoice skips students without a billable balance', async () => {
  let created = false;
  const academy = {
    getProgram: async () => ({ feeStructure: { feePerSemester: 100 } }),
    getStudentScholarship: async () => ({ discountType: 'fixed', discountValue: 100 }),
    createAutomaticTuitionInvoice: async () => {
      created = true;
      return { created: true, invoice: { id: 'invoice-1' } };
    },
  };

  const result = await issueStudentSessionTuitionInvoice(
    academy,
    student,
    session,
    null,
    async () => {}
  );

  assert.deepEqual(result, { status: 'skipped', reason: 'no_balance_due' });
  assert.equal(created, false);
});

test('current-session batch invoicing requires a current session and summarizes outcomes', async () => {
  const academy = {
    listStudentsForSession: async () => [student],
    getProgram: async () => null,
    getStudentScholarship: async () => null,
    createAutomaticTuitionInvoice: async () => {
      throw new Error('Should not create an invoice without a configured fee.');
    },
  };

  const summary = await issueSessionTuitionInvoices(academy, session, 'admin-1', async () => {});
  assert.deepEqual(summary, {
    eligibleStudents: 1,
    created: 0,
    existing: 0,
    skipped: 1,
    skipReasons: { fee_not_configured: 1 },
  });
  await assert.rejects(
    issueSessionTuitionInvoices(academy, { ...session, is_current: false }),
    /current Academy session/
  );
});
