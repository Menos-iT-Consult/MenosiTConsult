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
  const profile = {
    name: String(input?.name || '').trim(),
    phone: String(input?.phone || '').trim(),
  };
  if (!profile.name || profile.name.length > 120) return { error: 'Enter a name of 1 to 120 characters.' };
  if (profile.phone.length > 40) return { error: 'Phone number must be 40 characters or fewer.' };
  return { profile };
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
  validateStaffProfile,
  validateStaffTeam,
};
