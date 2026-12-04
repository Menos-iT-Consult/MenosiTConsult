const test = require('node:test');
const assert = require('node:assert/strict');
const {
  findUnknownCampaignVariables,
  personalizeCampaignText,
} = require('../lib/academy-campaign-variables');

test('personalizes supported campaign variables for each student', () => {
  const student = {
    firstName: 'Ama',
    middleName: 'Abena',
    lastName: 'Mensah',
    studentId: 'MITA-42',
    email: 'ama@example.test',
    phone: '0241234567',
  };

  assert.equal(
    personalizeCampaignText(
      'Hello {{first_name}} {{middle_name}} {{last_name}} ({{full_name}}), ID {{student_id}}, {{email}}, {{phone}}.',
      student
    ),
    'Hello Ama Abena Mensah (Ama Abena Mensah), ID MITA-42, ama@example.test, 0241234567.'
  );
});

test('replaces missing values with empty strings and identifies unsupported variables', () => {
  assert.equal(personalizeCampaignText('Hello {{first_name}}!', {}), 'Hello !');
  assert.deepEqual(findUnknownCampaignVariables('Hi {{first_name}} {{unknown}} {{unknown}} {{constructor}} {{ bad-name }}'), [
    '{{unknown}}',
    '{{constructor}}',
    '{{ bad-name }}',
  ]);
});

test('personalizes shared campaign name variables for tutors', () => {
  assert.equal(
    personalizeCampaignText('Hello {{first_name}} {{last_name}} ({{full_name}}).', { name: 'Ama Mensah' }),
    'Hello Ama Mensah (Ama Mensah).'
  );
});
