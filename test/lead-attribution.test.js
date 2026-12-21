const test = require('node:test');
const assert = require('node:assert/strict');
const {
  buildContactHref,
  getLeadSourceLabel,
  normalizeLeadSource,
  normalizeService,
} = require('../lib/lead-attribution');

test('builds a contact URL with an approved source and service', () => {
  assert.equal(
    buildContactHref('services-security', 'Cybersecurity'),
    '/contact?leadSource=services-security&service=Cybersecurity'
  );
});

test('preserves attribution for case study and service package enquiries', () => {
  assert.equal(
    buildContactHref('case-study-contact', 'Cybersecurity'),
    '/contact?leadSource=case-study-contact&service=Cybersecurity'
  );
  assert.equal(
    buildContactHref('service-package-foundations', 'IT Consulting'),
    '/contact?leadSource=service-package-foundations&service=IT+Consulting'
  );
});

test('rejects unknown attribution and service values', () => {
  assert.equal(normalizeLeadSource('external-value'), '');
  assert.equal(normalizeService('not-a-service'), '');
  assert.equal(buildContactHref('external-value', 'not-a-service'), '/contact');
  assert.equal(getLeadSourceLabel('external-value'), 'Unattributed');
});
