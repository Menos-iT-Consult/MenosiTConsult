import { NextResponse } from 'next/server';

const crypto = require('node:crypto');
const db = require('../../../../backend/db');
const mailer = require('../../../../backend/mailer');
const { noDbErrorResponse, requireDbResponse } = require('../../../../lib/api-helpers');
const { getStaffSiteUrl } = require('../../../../lib/staff-site-url');
const {
  createAndSendStaffNotifications,
  deliverPendingStaffNotificationEmails,
} = require('../../../../lib/staff-notification-delivery');

function isAuthorized(request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get('authorization') || '';
  if (!secret) return null;
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(authorization);
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
}

function startOfWeek(date) {
  const monday = new Date(Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate() - ((date.getUTCDay() + 6) % 7)
  ));
  return monday.toISOString().slice(0, 10);
}

export async function GET(request) {
  const authorized = isAuthorized(request);
  if (authorized === null) return NextResponse.json({ error: 'CRON_SECRET is not configured.' }, { status: 503 });
  if (!authorized) return NextResponse.json({ error: 'Not authorized.' }, { status: 401 });
  if (!db.pool) return requireDbResponse();

  try {
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const reminderCandidates = await db.listStaffTaskReminderCandidates();
    const reminders = reminderCandidates.filter((candidate) =>
      candidate.dueDate < today || candidate.dueDate === tomorrow
    ).map((candidate) => {
      const overdue = candidate.dueDate < today;
      const type = overdue ? 'task_overdue' : 'task_due_soon';
      return {
        staffId: candidate.staffId,
        type,
        title: overdue ? `Overdue task: ${candidate.title}` : `Task due tomorrow: ${candidate.title}`,
        body: `${candidate.priority.toUpperCase()} priority task due ${candidate.dueDate}. Open your portal to review the task.`,
        href: '/staff/portal',
        dedupeKey: `${type}:${candidate.taskId}:${candidate.staffId}:${overdue ? today : candidate.dueDate}`,
      };
    });

    const reminderRows = await db.createStaffNotifications(reminders);
    const recurringTasks = await db.generateRecurringStaffTasks(today);
    const recurringAssignments = [];
    for (const task of recurringTasks) {
      const assignees = await db.getStaffTaskAssignees(task.id);
      recurringAssignments.push(...assignees.map((staff) => ({
        staffId: staff.id,
        type: 'task_assigned',
        title: `Recurring task: ${task.title}`,
        body: `${task.priority.toUpperCase()} priority · ${task.category}\nDue: ${task.dueDate || today}\n\n${task.description}`,
        href: '/staff/portal',
        dedupeKey: `recurring-task:${task.id}:${staff.id}`,
      })));
    }
    const recurringDelivery = await createAndSendStaffNotifications({
      db,
      mailer,
      portalUrl: new URL('/staff/portal', getStaffSiteUrl(request)).toString(),
      notifications: recurringAssignments,
    });
    let weeklyRows = [];
    const now = new Date();
    if (now.getUTCDay() === 1) {
      const week = startOfWeek(now);
      const summaries = await db.listStaffWeeklyTaskSummaries();
      weeklyRows = await db.createStaffNotifications(summaries
        .filter((summary) => summary.openTasks > 0)
        .map((summary) => ({
          staffId: summary.id,
          type: 'weekly_summary',
          title: 'Your weekly work summary',
          body: `${summary.openTasks} open task${summary.openTasks === 1 ? '' : 's'} · ${summary.overdueTasks} overdue · ${summary.dueNextWeek} due this week. Open your portal to plan your work.`,
          href: '/staff/portal',
          dedupeKey: `weekly-summary:${week}:${summary.id}`,
        })));
    }

    const delivery = await deliverPendingStaffNotificationEmails({
      db,
      mailer,
      portalUrl: new URL('/staff/portal', getStaffSiteUrl(request)).toString(),
      limit: 200,
    });
    if (reminderRows.length || weeklyRows.length || recurringTasks.length || delivery.emailErrors || recurringDelivery.emailErrors) {
      await db.recordStaffAuditLog({
        actorType: 'system',
        actorName: 'Notification scheduler',
        action: 'notifications.processed',
        entityType: 'notification_batch',
        entityId: today,
        summary: `Created ${reminderRows.length} task reminders, ${recurringTasks.length} recurring tasks, and ${weeklyRows.length} weekly summaries; sent ${delivery.emailsSent + recurringDelivery.emailsSent} emails.`,
        metadata: { emailErrors: delivery.emailErrors + recurringDelivery.emailErrors },
      });
    }
    return NextResponse.json({
      remindersCreated: reminderRows.length,
      recurringTasksCreated: recurringTasks.length,
      weeklySummariesCreated: weeklyRows.length,
      emailsSent: delivery.emailsSent + recurringDelivery.emailsSent,
      emailErrors: delivery.emailErrors + recurringDelivery.emailErrors,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Staff notification scheduler error:', error);
    return NextResponse.json({ error: 'Could not process staff notifications.' }, { status: 500 });
  }
}
