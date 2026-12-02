const { calculateSemesterFee } = require('./academy-finance');
const { sendStudentNotification } = require('./academy-notifications');

function dateAfterDays(date, days) {
  const result = new Date(Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate() + days
  ));
  return result.toISOString().slice(0, 10);
}

async function issueStudentSessionTuitionInvoice(
  academy,
  student,
  session,
  createdBy = null,
  notify = sendStudentNotification,
  now = new Date()
) {
  if (!student.programId) return { status: 'skipped', reason: 'program_not_assigned' };

  const [program, scholarship] = await Promise.all([
    academy.getProgram(student.programId),
    academy.getStudentScholarship(student.id),
  ]);
  const semesterFee = calculateSemesterFee(program?.feeStructure?.feePerSemester, scholarship);
  if (!semesterFee) return { status: 'skipped', reason: 'fee_not_configured' };
  if (semesterFee.amountDue <= 0) return { status: 'skipped', reason: 'no_balance_due' };

  const result = await academy.createAutomaticTuitionInvoice({
    studentId: student.id,
    sessionId: session.id,
    title: `${session.name} tuition`,
    amount: semesterFee.amountDue,
    dueDate: dateAfterDays(now, 30),
    createdBy,
  });
  if (!result.created) return { status: 'existing', invoice: result.invoice };

  const amount = new Intl.NumberFormat('en-GH', {
    style: 'currency',
    currency: 'GHS',
  }).format(semesterFee.amountDue);
  const dueDate = result.invoice.due_date;
  const notification = await notify(student, {
    type: 'invoice_issued',
    subject: `New Academy invoice: ${session.name} tuition`,
    message: `${session.name} tuition invoice issued: ${amount}. Due: ${dueDate}. Sign in to the portal to review your invoice.`,
    metadata: { invoiceId: result.invoice.id, sessionId: session.id },
  });
  return { status: 'created', invoice: result.invoice, notification };
}

async function issueSessionTuitionInvoices(
  academy,
  session,
  createdBy = null,
  notify = sendStudentNotification
) {
  if (!session?.id || session.is_current !== true) {
    throw new Error('Automatic tuition invoices require a current Academy session.');
  }

  const students = await academy.listStudentsForSession(session.id);
  const results = [];
  for (const student of students) {
    results.push(await issueStudentSessionTuitionInvoice(academy, student, session, createdBy, notify));
  }

  return {
    eligibleStudents: students.length,
    created: results.filter((result) => result.status === 'created').length,
    existing: results.filter((result) => result.status === 'existing').length,
    skipped: results.filter((result) => result.status === 'skipped').length,
    skipReasons: results.reduce((reasons, result) => {
      if (result.status === 'skipped') {
        reasons[result.reason] = (reasons[result.reason] || 0) + 1;
      }
      return reasons;
    }, {}),
  };
}

module.exports = {
  dateAfterDays,
  issueStudentSessionTuitionInvoice,
  issueSessionTuitionInvoices,
};
