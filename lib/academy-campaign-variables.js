const CAMPAIGN_VARIABLES = [
  { token: '{{first_name}}', label: 'First name' },
  { token: '{{middle_name}}', label: 'Middle name' },
  { token: '{{last_name}}', label: 'Last name' },
  { token: '{{full_name}}', label: 'Full name' },
  { token: '{{student_id}}', label: 'Student ID' },
  { token: '{{email}}', label: 'Email' },
  { token: '{{phone}}', label: 'Phone' },
];

const VARIABLE_VALUES = {
  first_name: (recipient) => recipient.firstName || String(recipient.name || '').trim().split(/\s+/)[0],
  middle_name: (recipient) => recipient.middleName,
  last_name: (recipient) => recipient.lastName || String(recipient.name || '').trim().split(/\s+/).slice(1).join(' '),
  full_name: (recipient) => [recipient.firstName, recipient.middleName, recipient.lastName].filter(Boolean).join(' ') || recipient.name,
  student_id: (recipient) => recipient.studentId,
  email: (recipient) => recipient.email,
  phone: (recipient) => recipient.phone,
};

const VARIABLE_NAMES = new Set(Object.keys(VARIABLE_VALUES));

function findUnknownCampaignVariables(text) {
  const unknown = new Set();
  for (const match of String(text || '').matchAll(/{{([\s\S]*?)}}/g)) {
    const name = match[1].trim();
    if (!VARIABLE_NAMES.has(name)) unknown.add(match[0]);
  }
  return Array.from(unknown);
}

function personalizeCampaignText(text, recipient) {
  return String(text || '').replace(/{{\s*([a-z][a-z0-9_]*)\s*}}/g, (token, name) => {
    const getValue = Object.prototype.hasOwnProperty.call(VARIABLE_VALUES, name)
      ? VARIABLE_VALUES[name]
      : null;
    return getValue ? String(getValue(recipient) || '') : token;
  });
}

module.exports = {
  CAMPAIGN_VARIABLES,
  findUnknownCampaignVariables,
  personalizeCampaignText,
};
