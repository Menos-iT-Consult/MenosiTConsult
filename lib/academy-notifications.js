const academy = require('../backend/academy-db');
const mailer = require('../backend/mailer');
const { sendAcademySms } = require('./academy-sms');

async function deliver(channel, recipient, notification, send, log, logRecipientId) {
  let delivery;
  try {
    delivery = await send({
      to: recipient.email,
      phone: recipient.phone,
      subject: notification.subject,
      message: channel === 'email' ? notification.emailMessage : notification.smsMessage,
      audienceType: notification.metadata?.audienceType,
    });
  } catch (error) {
    delivery = { ok: false, error: error.message || String(error) };
  }

  const result = {
    sent: delivery?.ok === true,
    error: delivery?.ok === true ? '' : delivery?.error || 'The notification could not be sent.',
  };
  try {
    await log({
      studentId: logRecipientId(recipient),
      channel,
      type: notification.type,
      status: result.sent ? 'sent' : 'failed',
      error: result.error || null,
      payload: notification.metadata || null,
    });
  } catch (error) {
    console.error(`Academy ${channel} notification log failed:`, error);
  }
  return result;
}

async function sendStudentNotification(
  recipient,
  {
    type,
    subject,
    message,
    emailMessage = message,
    smsMessage = message,
    metadata = null,
    channels = ['email', 'sms'],
  },
  {
    emailSender = mailer.sendAcademyNotificationEmail,
    smsSender = sendAcademySms,
    log = academy.logNotification,
    portalLog = academy.createStudentPortalNotification,
    logRecipientId = (value) => value.id,
  } = {}
) {
  if (!recipient || !recipient.id || !type || !subject) {
    throw new Error('A recipient, notification type, and subject are required.');
  }
  if (!Array.isArray(channels) || channels.some((channel) => !['email', 'sms'].includes(channel))) {
    throw new Error('Notification channels must be email and/or SMS.');
  }
  if (
    (channels.includes('email') && !emailMessage) ||
    (channels.includes('sms') && !smsMessage)
  ) {
    throw new Error('Message content is required for every selected notification channel.');
  }
  const notification = { type, subject, emailMessage, smsMessage, metadata };
  if (typeof portalLog === 'function') {
    try {
      await portalLog({
        studentId: recipient.id,
        type,
        title: subject,
        message: message || emailMessage,
        metadata,
      });
    } catch (error) {
      console.error('Academy student portal notification create failed:', error);
    }
  }
  const result = {
    email: { sent: false, skipped: true, error: '' },
    sms: { sent: false, skipped: true, error: '' },
  };
  await Promise.all(channels.map(async (channel) => {
    result[channel] = await deliver(
      channel,
      recipient,
      notification,
      channel === 'email' ? emailSender : smsSender,
      log,
      logRecipientId
    );
  }));
  return result;
}

async function sendStudentNotifications(students, notification, options) {
  const results = [];
  for (let index = 0; index < students.length; index += 5) {
    const batch = students.slice(index, index + 5);
    results.push(...await Promise.all(
      batch.map((student) => sendStudentNotification(
        student,
        typeof notification === 'function' ? notification(student) : notification,
        options
      ))
    ));
  }
  return results;
}

function summarizeStudentNotifications(results) {
  return {
    recipients: results.length,
    emailSent: results.filter((result) => result.email.sent).length,
    smsSent: results.filter((result) => result.sms.sent).length,
    emailFailed: results.filter((result) => !result.email.sent && !result.email.skipped).length,
    smsFailed: results.filter((result) => !result.sms.sent && !result.sms.skipped).length,
    emailSkipped: results.filter((result) => result.email.skipped).length,
    smsSkipped: results.filter((result) => result.sms.skipped).length,
  };
}

module.exports = {
  sendStudentNotification,
  sendStudentNotifications,
  summarizeStudentNotifications,
};
