const { cleanImage, cleanStatus, cleanStr } = require('./manage-helpers');

function initialsForName(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

function normalizeTeamMember(input, existing = {}) {
  const name = cleanStr(input.name === undefined ? existing.name : input.name).slice(0, 120);
  const role = cleanStr(input.role === undefined ? existing.role : input.role).slice(0, 120);
  const bio = cleanStr(input.bio === undefined ? existing.bio : input.bio).slice(0, 1200);
  const rawInitials = input.initials === undefined ? existing.initials : input.initials;
  const initials = (cleanStr(rawInitials) || initialsForName(name)).slice(0, 4).toUpperCase();
  const rawHue = input.hue === undefined ? existing.hue : input.hue;
  const hueValue = Number(rawHue);
  const hue = Number.isFinite(hueValue) ? Math.min(359, Math.max(0, Math.round(hueValue))) : 210;
  const rawSortOrder = input.sortOrder === undefined ? existing.sortOrder : input.sortOrder;
  const sortOrderValue = Number(rawSortOrder);
  const sortOrder = Number.isFinite(sortOrderValue)
    ? Math.min(10000, Math.max(0, Math.round(sortOrderValue)))
    : 0;
  const rawTags = input.tags === undefined ? existing.tags : input.tags;
  const tags = Array.isArray(rawTags)
    ? rawTags.map(cleanStr).filter(Boolean).map((tag) => tag.slice(0, 36)).slice(0, 8)
    : [];
  const rawImage = input.image === undefined ? existing.image : input.image;

  return {
    member: {
      name,
      role,
      bio,
      initials,
      hue,
      tags,
      image: cleanImage(rawImage),
      sortOrder,
      status: cleanStatus(input.status, existing.status || 'published'),
    },
    errors: [
      !name ? 'Name is required.' : '',
      !role ? 'Role or title is required.' : '',
    ].filter(Boolean),
  };
}

module.exports = { normalizeTeamMember };
