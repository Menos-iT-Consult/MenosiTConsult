const MAX_STAFF_FILE_BYTES = 3 * 1024 * 1024;
const STAFF_FILE_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'text/plain',
  'text/csv',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateStaffTeam(input) {
  const team = {
    name: String(input?.name || '').trim(),
    description: String(input?.description || '').trim(),
    memberIds: Array.isArray(input?.memberIds)
      ? [...new Set(input.memberIds.map((id) => String(id).trim()).filter(Boolean))]
      : [],
  };
  if (!team.name || team.name.length > 100) return { error: 'Enter a team name of 1 to 100 characters.' };
  if (team.description.length > 500) return { error: 'Team description must be 500 characters or fewer.' };
  if (team.memberIds.length > 100 || team.memberIds.some((id) => id.length > 100)) {
    return { error: 'Choose up to 100 valid team members.' };
  }
  return { team };
}

function validateStaffAnnouncement(input) {
  const announcement = {
    title: String(input?.title || '').trim(),
    body: String(input?.body || '').trim(),
    teamId: String(input?.teamId || '').trim(),
    published: input?.published === true,
  };
  if (!announcement.title || announcement.title.length > 160) {
    return { error: 'Enter an announcement title of 1 to 160 characters.' };
  }
  if (!announcement.body || announcement.body.length > 5000) {
    return { error: 'Enter announcement text of 1 to 5,000 characters.' };
  }
  if (announcement.teamId.length > 100) return { error: 'Choose a valid target team.' };
  return { announcement };
}

function validateStaffLeaveRequest(input) {
  const leave = {
    startDate: String(input?.startDate || '').trim(),
    endDate: String(input?.endDate || '').trim(),
    reason: String(input?.reason || '').trim(),
  };
  if (!isValidDate(leave.startDate) || !isValidDate(leave.endDate) || leave.endDate < leave.startDate) {
    return { error: 'Enter a valid leave start date and end date.' };
  }
  if (!leave.reason || leave.reason.length > 2000) {
    return { error: 'Enter a reason of 1 to 2,000 characters.' };
  }
  return { leave };
}

function validateStaffCalendarEvent(input) {
  const event = {
    title: String(input?.title || '').trim(),
    details: String(input?.details || '').trim(),
    startDate: String(input?.startDate || '').trim(),
    endDate: String(input?.endDate || '').trim(),
    teamId: String(input?.teamId || '').trim(),
    allDay: input?.allDay !== false,
  };
  if (!event.title || event.title.length > 160) return { error: 'Enter an event title of 1 to 160 characters.' };
  if (event.details.length > 2000) return { error: 'Event details must be 2,000 characters or fewer.' };
  if (!isValidDate(event.startDate) || (event.endDate && !isValidDate(event.endDate))) {
    return { error: 'Enter valid event dates.' };
  }
  if (event.endDate && event.endDate < event.startDate) return { error: 'Event end date must be on or after the start date.' };
  if (event.teamId.length > 100) return { error: 'Choose a valid target team.' };
  return { event };
}

function validateStaffComment(input) {
  const body = String(input?.body || '').trim();
  if (!body || body.length > 2000) return { error: 'Enter a comment of 1 to 2,000 characters.' };
  return { body };
}

function validateStaffProfile(input) {
  if (input?.skills !== undefined && !Array.isArray(input.skills)) {
    return { error: 'Skills must be supplied as a list.' };
  }
  if (Array.isArray(input?.skills) && input.skills.some((skill) => typeof skill !== 'string')) {
    return { error: 'Each skill must be text.' };
  }
  const skills = [...new Set((input?.skills || []).map((skill) => skill.trim()).filter(Boolean))];
  const profile = {
    name: String(input?.name || '').trim(),
    phone: String(input?.phone || '').trim(),
    skills,
  };
  if (!profile.name || profile.name.length > 120) return { error: 'Enter a name of 1 to 120 characters.' };
  if (profile.phone.length > 40) return { error: 'Phone number must be 40 characters or fewer.' };
  if (skills.length > 20 || skills.some((skill) => skill.length > 50)) return { error: 'Add up to 20 skills, each 50 characters or fewer.' };
  return { profile };
}

function validateStaffKnowledgeArticle(input) {
  const article = {
    title: String(input?.title || '').trim(),
    category: String(input?.category || 'General').trim() || 'General',
    content: String(input?.content || '').trim(),
    published: input?.published !== false,
  };
  if (!article.title || article.title.length > 160) return { error: 'Enter a title of 1 to 160 characters.' };
  if (article.category.length > 80) return { error: 'Category must be 80 characters or fewer.' };
  if (!article.content || article.content.length > 20000) return { error: 'Enter content of 1 to 20,000 characters.' };
  return { article };
}

function validateStaffRequest(input) {
  const request = {
    requestType: String(input?.requestType || ''),
    title: String(input?.title || '').trim(),
    details: String(input?.details || '').trim(),
    amount: input?.amount === '' || input?.amount == null ? null : Number(input.amount),
    currency: String(input?.currency || 'GHS').trim().toUpperCase(),
  };
  if (!['expense', 'equipment'].includes(request.requestType)) return { error: 'Choose an expense or equipment request.' };
  if (!request.title || request.title.length > 160) return { error: 'Enter a title of 1 to 160 characters.' };
  if (!request.details || request.details.length > 3000) return { error: 'Enter details of 1 to 3,000 characters.' };
  if (request.requestType === 'expense' && (!Number.isFinite(request.amount) || request.amount <= 0 || request.amount > 100000000)) {
    return { error: 'Enter a valid expense amount greater than zero.' };
  }
  if (request.requestType === 'equipment') request.amount = null;
  if (!/^[A-Z]{3}$/.test(request.currency)) return { error: 'Currency must be a three-letter code.' };
  return { request };
}

function validateStaffGoal(input) {
  const goal = {
    title: String(input?.title || '').trim(),
    details: String(input?.details || '').trim(),
    dueDate: String(input?.dueDate || '').trim(),
  };
  if (!goal.title || goal.title.length > 160) return { error: 'Enter a goal title of 1 to 160 characters.' };
  if (goal.details.length > 2000) return { error: 'Goal details must be 2,000 characters or fewer.' };
  if (goal.dueDate && !isValidDate(goal.dueDate)) return { error: 'Enter a valid goal due date.' };
  return { goal };
}

function validateStaffGoalCheckin(input) {
  const checkin = {
    note: String(input?.note || '').trim(),
    progress: Number(input?.progress),
  };
  if (!checkin.note || checkin.note.length > 2000) return { error: 'Enter a progress update of 1 to 2,000 characters.' };
  if (!Number.isInteger(checkin.progress) || checkin.progress < 0 || checkin.progress > 100) return { error: 'Progress must be a whole number from 0 to 100.' };
  return { checkin };
}

function validateStaffPoll(input) {
  const poll = {
    question: String(input?.question || '').trim(),
    options: Array.isArray(input?.options) ? input.options.map((option) => String(option).trim()).filter(Boolean) : [],
  };
  if (!poll.question || poll.question.length > 300) return { error: 'Enter a poll question of 1 to 300 characters.' };
  if (poll.options.length < 2 || poll.options.length > 8 || poll.options.some((option) => option.length > 120)) {
    return { error: 'Add 2 to 8 answer options, each 120 characters or fewer.' };
  }
  if (new Set(poll.options.map((option) => option.toLowerCase())).size !== poll.options.length) {
    return { error: 'Poll answer options must be unique.' };
  }
  return { poll };
}

function validateStaffFeedback(input, feedbackType) {
  const feedback = {
    message: String(input?.message || '').trim(),
    recipientId: String(input?.recipientId || '').trim(),
    anonymous: input?.anonymous === true,
  };
  if (!['suggestion', 'kudos'].includes(feedbackType)) return { error: 'Choose a valid feedback type.' };
  if (!feedback.message || feedback.message.length > 2000) return { error: 'Enter a message of 1 to 2,000 characters.' };
  if (feedbackType === 'kudos' && (!feedback.recipientId || feedback.anonymous)) return { error: 'Choose a staff member to recognize.' };
  if (feedbackType === 'suggestion') feedback.recipientId = '';
  return { feedback };
}

function validateStaffDocument(input) {
  const document = {
    title: String(input?.title || '').trim(),
    category: String(input?.category || 'General').trim() || 'General',
  };
  if (!document.title || document.title.length > 120) {
    return { error: 'Enter a document title of 1 to 120 characters.' };
  }
  if (document.category.length > 60) return { error: 'Category must be 60 characters or fewer.' };
  return { document };
}

function validateStaffFile(fileName, contentType, size) {
  const name = String(fileName || '').replace(/[\\/]/g, ' ').replace(/[\u0000-\u001f\u007f]/g, '').trim();
  const mime = String(contentType || '').toLowerCase().split(';')[0].trim();
  const byteSize = Number(size);
  if (!name || name.length > 180) return { error: 'File name must be between 1 and 180 characters.' };
  if (!STAFF_FILE_TYPES.has(mime)) return { error: 'Use a PDF, Word, Excel, CSV, text, JPEG, PNG, or WebP file.' };
  if (!Number.isInteger(byteSize) || byteSize < 1 || byteSize > MAX_STAFF_FILE_BYTES) {
    return { error: 'Files must be between 1 byte and 3 MB.' };
  }
  return { file: { name, contentType: mime, size: byteSize } };
}

module.exports = {
  MAX_STAFF_FILE_BYTES,
  STAFF_FILE_TYPES,
  isValidDate,
  validateStaffAnnouncement,
  validateStaffCalendarEvent,
  validateStaffComment,
  validateStaffDocument,
  validateStaffFile,
  validateStaffLeaveRequest,
  validateStaffKnowledgeArticle,
  validateStaffRequest,
  validateStaffGoal,
  validateStaffGoalCheckin,
  validateStaffPoll,
  validateStaffFeedback,
  validateStaffProfile,
  validateStaffTeam,
};
