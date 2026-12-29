const CAREER_TYPES = new Set(['job', 'internship']);
const CAREER_STATUSES = new Set(['draft', 'published', 'closed']);
const APPLICATION_STATUSES = new Set(['new', 'reviewing', 'shortlisted', 'rejected', 'passed', 'failed']);
const MAX_RESUME_BYTES = 4 * 1024 * 1024;
const RESUME_TYPES = new Map([
  ['.pdf', 'application/pdf'],
  ['.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
]);

function normalizeCareerPosting(input) {
  const posting = {
    title: String(input?.title || '').trim(),
    type: String(input?.type || '').trim(),
    department: String(input?.department || '').trim(),
    location: String(input?.location || '').trim(),
    employmentType: String(input?.employmentType || '').trim(),
    summary: String(input?.summary || '').trim(),
    description: String(input?.description || '').trim(),
    requirements: String(input?.requirements || '').trim(),
    deadline: String(input?.deadline || '').trim(),
    status: String(input?.status || 'draft').trim(),
  };
  if (!posting.title || posting.title.length > 160) return { error: 'Enter a job title of 1 to 160 characters.' };
  if (!CAREER_TYPES.has(posting.type)) return { error: 'Choose either a job or internship posting.' };
  if (!posting.location || posting.location.length > 120) return { error: 'Enter a location of 1 to 120 characters.' };
  if (!posting.employmentType || posting.employmentType.length > 80) return { error: 'Enter an employment type of 1 to 80 characters.' };
  if (!posting.summary || posting.summary.length > 300) return { error: 'Enter a short summary of up to 300 characters.' };
  if (!posting.description || posting.description.length > 8000) return { error: 'Enter a description of 1 to 8,000 characters.' };
  if (posting.requirements.length > 5000) return { error: 'Requirements must be 5,000 characters or fewer.' };
  if (posting.department.length > 120) return { error: 'Department must be 120 characters or fewer.' };
  if (posting.deadline) {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(posting.deadline)
      ? new Date(`${posting.deadline}T00:00:00.000Z`)
      : null;
    if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== posting.deadline) {
      return { error: 'Enter a valid application deadline.' };
    }
  }
  if (!CAREER_STATUSES.has(posting.status)) return { error: 'Choose draft, published, or closed status.' };
  return { posting };
}

function validateCareerApplication(input) {
  const application = {
    postingId: String(input?.postingId || '').trim(),
    name: String(input?.name || '').trim(),
    email: String(input?.email || '').trim().toLowerCase(),
    phone: String(input?.phone || '').trim(),
    coverLetter: String(input?.coverLetter || '').trim(),
    consent: input?.consent === true,
  };
  if (!application.postingId || application.postingId.length > 100) return { error: 'Choose a valid job posting.' };
  if (!application.name || application.name.length > 120) return { error: 'Enter your name (up to 120 characters).' };
  if (application.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(application.email)) {
    return { error: 'Enter a valid email address.' };
  }
  if (application.phone.length > 30) return { error: 'Phone number must be 30 characters or fewer.' };
  if (application.coverLetter.length > 4000) return { error: 'Cover letter must be 4,000 characters or fewer.' };
  if (!application.consent) return { error: 'Please confirm the privacy notice before submitting.' };
  return { application };
}

function validateCareerResume(filename, bytes) {
  const name = String(filename || '').replace(/\\/g, '/').split('/').pop().trim();
  if (!name || name.length > 180) return { error: 'Use a file name of 1 to 180 characters.' };
  if (!Buffer.isBuffer(bytes) || bytes.length === 0) return { error: 'The uploaded resume is empty.' };
  if (bytes.length > MAX_RESUME_BYTES) return { error: 'Resume files must be 4 MB or smaller.' };

  const extension = name.toLowerCase().slice(name.lastIndexOf('.'));
  const contentType = RESUME_TYPES.get(extension);
  if (!contentType) return { error: 'Upload a PDF or DOCX resume.' };
  const isPdf = extension === '.pdf' && bytes.subarray(0, 5).toString('ascii') === '%PDF-';
  const isDocx = extension === '.docx' &&
    bytes.length >= 4 &&
    bytes[0] === 0x50 && bytes[1] === 0x4b &&
    [0x03, 0x05, 0x07].includes(bytes[2]) &&
    [0x04, 0x06, 0x08].includes(bytes[3]);
  if (!isPdf && !isDocx) return { error: 'The file contents do not match a supported PDF or DOCX resume.' };

  return { filename: name, contentType };
}

function isCareerApplicationStatus(value) {
  return APPLICATION_STATUSES.has(value);
}

module.exports = {
  APPLICATION_STATUSES,
  CAREER_STATUSES,
  CAREER_TYPES,
  MAX_RESUME_BYTES,
  isCareerApplicationStatus,
  normalizeCareerPosting,
  validateCareerApplication,
  validateCareerResume,
};
