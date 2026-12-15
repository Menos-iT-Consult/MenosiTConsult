function buildDefaultPasswordResetNotification(student, portalUrl) {
  const studentId = String(student?.studentId || '').trim();
  if (!studentId) throw new Error('The student does not have a Student ID.');

  const firstName = String(student.firstName || 'Student')
    .replace(/[\r\n]/g, ' ')
    .trim() || 'Student';
  const message = `Hello ${firstName}, your MITA Academy password has been reset. Your Student ID is ${studentId}; it is also your temporary password. Sign in at ${portalUrl} and change it immediately.`;

  return {
    type: 'password_reset_to_default',
    subject: 'Your MITA Academy password was reset',
    emailMessage: `Hello ${firstName},\n\nAn Academy administrator reset your MITA Academy password.\n\nStudent ID: ${studentId}\nTemporary password: ${studentId}\n\nSign in at ${portalUrl} and change your password immediately. If you did not expect this reset, contact the Academy.`,
    smsMessage: message,
  };
}

module.exports = { buildDefaultPasswordResetNotification };
