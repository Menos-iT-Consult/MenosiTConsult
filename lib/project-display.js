export const PROJECT_CATEGORY_LABELS = {
  network: 'Network',
  security: 'Cybersecurity',
  cloud: 'Cloud',
  webdev: 'Web Development',
  softdev: 'Software Development',
  consult: 'Consulting',
  support: 'IT Support',
  data: 'Data Management',
};

export const PROJECT_CATEGORY_IMAGES = {
  network: '/assets/main-site/network-infrastructure.webp',
  security: '/assets/main-site/digital-security.webp',
  cloud: '/assets/main-site/cloud-computing.webp',
  webdev: '/assets/main-site/web-development.webp',
  softdev: '/assets/main-site/software-development.webp',
  consult: '/assets/main-site/collaborative-planning.webp',
  support: '/assets/main-site/it-support.webp',
  data: '/assets/main-site/data-center.webp',
};

export function projectImage(project) {
  return project?.image || PROJECT_CATEGORY_IMAGES[project?.category] || PROJECT_CATEGORY_IMAGES.consult;
}

export function projectServiceName(category) {
  return PROJECT_CATEGORY_LABELS[category] || 'IT Consulting';
}
