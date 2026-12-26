async function deliverRows({ db, mailer, rows, portalUrl }) {
  const deliveries = await Promise.all(rows.map(async (notification) => {
    const delivery = await mailer.sendStaffPortalNotificationEmail({
      to: notification.email,
      name: notification.name,
      title: notification.title,
      message: notification.body,
      portalUrl,
    });
    await db.setStaffNotificationEmailResult(notification.id, delivery.ok, delivery.error || '');
    return delivery;
  }));
  const failures = deliveries.filter((delivery) => !delivery.ok);
  return {
    notificationsCreated: rows.length,
    emailsSent: deliveries.length - failures.length,
    emailErrors: failures.length,
  };
}

async function createAndSendStaffNotifications({ db, mailer, notifications, portalUrl }) {
  const rows = await db.createStaffNotifications(notifications);
  const claimedRows = await db.claimStaffNotificationEmailsByIds(rows.map((notification) => notification.id));
  const result = await deliverRows({ db, mailer, rows: claimedRows, portalUrl });
  return { ...result, notificationsCreated: rows.length };
}

async function deliverPendingStaffNotificationEmails({ db, mailer, portalUrl, limit = 100 }) {
  const rows = await db.claimPendingStaffNotificationEmails(limit);
  return deliverRows({ db, mailer, rows, portalUrl });
}

module.exports = {
  createAndSendStaffNotifications,
  deliverPendingStaffNotificationEmails,
};
