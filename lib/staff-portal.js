const crypto = require('crypto');

const INVITATION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
const TOKEN_PATTERN = /^[a-f0-9]{64}$/i;
const TASK_STATUSES = new Set(['pending', 'in_progress', 'completed']);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function createStaffInvitationToken(now = new Date()) {
  const token = crypto.randomBytes(32).toString('hex');
  return {
    token,
    tokenHash: crypto.createHash('sha256').update(token).digest('hex'),
    expiresAt: new Date(now.getTime() + INVITATION_LIFETIME_MS).toISOString(),
  };
}

function hashStaffInvitationToken(token) {
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) return null;
  return crypto.createHash('sha256').update(token).digest('hex');
}

function validateStaffAccount(input) {
  const account = {
    name: String(input?.name || '').trim(),
    email: String(input?.email || '').trim().toLowerCase(),
  };
  if (!account.name || account.name.length > 120) {
    return { error: 'Enter a name of 1 to 120 characters.' };
  }
  if (account.email.length > 254 || !EMAIL_PATTERN.test(account.email)) {
    return { error: 'Enter a valid email address.' };
  }
  return { account };
}

function validateStaffTask(input) {
  const task = {
    staffId: String(input?.staffId || '').trim(),
    teamId: String(input?.teamId || '').trim(),
    ownerStaffId: String(input?.ownerStaffId || '').trim(),
    title: String(input?.title || '').trim(),
    description: String(input?.description || '').trim(),
    category: String(input?.category || 'General').trim() || 'General',
    priority: String(input?.priority || 'normal').trim(),
    dueDate: String(input?.dueDate || '').trim(),
    dependencyId: String(input?.dependencyId || '').trim(),
    recurrence: String(input?.recurrence || '').trim(),
    templateId: String(input?.templateId || '').trim(),
  };
  if (
    task.staffId.length > 100 ||
    task.teamId.length > 100 ||
    task.ownerStaffId.length > 100 ||
    task.dependencyId.length > 100 ||
    task.templateId.length > 100 ||
    Boolean(task.staffId) === Boolean(task.teamId)
  ) {
    return { error: 'Choose one staff member or one team.' };
  }
  if ((task.teamId && !task.ownerStaffId) || (task.staffId && task.ownerStaffId)) {
    return { error: 'Choose a task lead only when assigning the task to a team.' };
  }
  if (!task.title || task.title.length > 160) return { error: 'Enter a task title of 1 to 160 characters.' };
  if (!task.description || task.description.length > 4000) {
    return { error: 'Enter task details of 1 to 4,000 characters.' };
  }
  if (task.category.length > 80) return { error: 'Task category must be 80 characters or fewer.' };
  if (!['low', 'normal', 'high'].includes(task.priority)) {
    return { error: 'Choose a valid task priority.' };
  }
  if (!['', 'weekly', 'monthly'].includes(task.recurrence)) return { error: 'Choose no recurrence, weekly, or monthly.' };
  if (task.dueDate) {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)
      ? new Date(`${task.dueDate}T00:00:00.000Z`)
      : null;
    if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== task.dueDate) {
      return { error: 'Enter a valid task due date.' };
    }
  }
  return { task };
}

function isStaffTaskStatus(value) {
  return TASK_STATUSES.has(value);
}

module.exports = {
  EMAIL_PATTERN,
  INVITATION_LIFETIME_MS,
  TASK_STATUSES,
  createStaffInvitationToken,
  hashStaffInvitationToken,
  isStaffTaskStatus,
  validateStaffAccount,
  validateStaffTask,
};
