const itReadinessChecklist = {
  title: 'Small-Business IT Readiness Checklist',
  introduction:
    'Use this checklist to review practical steps that can help protect your business systems and prepare your team for common technology disruptions.',
  categories: [
    {
      title: 'Accounts and access',
      items: [
        'Enable multi-factor authentication on email, banking, cloud storage, and administrator accounts.',
        'Give each worker an individual account instead of sharing passwords.',
        'Remove access promptly when a worker or supplier no longer needs it.',
        'Use a trusted password manager and unique passwords for important accounts.',
      ],
    },
    {
      title: 'Devices and updates',
      items: [
        'Keep computers, phones, browsers, and business applications updated.',
        'Replace or isolate devices that no longer receive security updates.',
        'Enable device screen locks and encryption where available.',
        'Use reputable endpoint protection and review its alert status.',
      ],
    },
    {
      title: 'Business data and backups',
      items: [
        'Identify the files and systems the business needs to operate.',
        'Back up important data automatically to a separate, protected location.',
        'Test restoring a sample file or system instead of assuming backups work.',
        'Limit shared-folder access to people who need it.',
      ],
    },
    {
      title: 'Network and Wi-Fi',
      items: [
        'Change default router and Wi-Fi administrator credentials.',
        'Install router firmware updates and use modern Wi-Fi security settings.',
        'Use a separate guest Wi-Fi network for visitors where available.',
        'Restrict remote access to approved users and secure methods.',
      ],
    },
    {
      title: 'Email and payment safety',
      items: [
        'Treat unexpected links, attachments, and urgent payment requests with care.',
        'Verify bank-detail or payment changes using a known phone number.',
        'Give staff a clear way to report suspicious messages quickly.',
        'Ask your email provider or IT support about domain email protections.',
      ],
    },
    {
      title: 'Continuity and recovery',
      items: [
        'Write down who to contact if email, internet, or business systems stop working.',
        'List essential suppliers, account owners, and support contact details.',
        'Decide which business activities must be restored first after an outage.',
        'Review the recovery steps with the people who may need to use them.',
      ],
    },
    {
      title: 'Privacy and good practice',
      items: [
        'Collect and keep only the customer and staff information the business needs.',
        'Limit access to sensitive information and remove outdated copies safely.',
        'Agree how staff should store, share, and dispose of business information.',
        'Check applicable legal and contractual obligations with a qualified adviser.',
      ],
    },
  ],
};

module.exports = itReadinessChecklist;
