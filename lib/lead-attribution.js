const SERVICES = [
  'Network Design & Implementation',
  'Cybersecurity',
  'Cloud Solutions',
  'Web Development',
  'Software Development',
  'IT Consulting',
  'IT Support',
  'Data Management',
  'Not sure yet',
];

const LEAD_SOURCES = {
  'home-hero': 'Homepage hero',
  'home-contact': 'Homepage contact callout',
  'home-phone': 'Homepage phone fallback',
  'site-header': 'Site header contact link',
  'site-footer': 'Site footer contact link',
  'about-contact': 'About page callout',
  'portfolio-contact': 'Portfolio callout',
  'project-card': 'Portfolio project card',
  'case-study-contact': 'Case study callout',
  'testimonials-contact': 'Testimonials page callout',
  'blog-index': 'Blog page callout',
  'blog-sidebar': 'Blog sidebar callout',
  'blog-post': 'Blog article callout',
  'terms-contact': 'Terms page contact link',
  'services-general': 'Services page callout',
  'services-network': 'Network service',
  'services-security': 'Cybersecurity service',
  'services-cloud': 'Cloud service',
  'services-webdev': 'Web development service',
  'services-softdev': 'Software development service',
  'services-consulting': 'IT consulting service',
  'services-support': 'IT support service',
  'services-data': 'Data management service',
  'service-package-foundations': 'IT foundations package',
  'service-package-security': 'Security and continuity package',
  'service-package-support': 'Ongoing IT support package',
};

function normalizeService(value) {
  return SERVICES.includes(value) ? value : '';
}

function normalizeLeadSource(value) {
  return Object.prototype.hasOwnProperty.call(LEAD_SOURCES, value) ? value : '';
}

function getLeadSourceLabel(value) {
  return LEAD_SOURCES[normalizeLeadSource(value)] || 'Unattributed';
}

function buildContactHref(leadSource, service) {
  const params = new URLSearchParams();
  const source = normalizeLeadSource(leadSource);
  const selectedService = normalizeService(service);
  if (source) params.set('leadSource', source);
  if (selectedService) params.set('service', selectedService);
  const query = params.toString();
  return query ? `/contact?${query}` : '/contact';
}

module.exports = {
  buildContactHref,
  getLeadSourceLabel,
  normalizeLeadSource,
  normalizeService,
};
