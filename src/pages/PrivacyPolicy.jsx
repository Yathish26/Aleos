import TermsPage from '../components/TermsPage'

// DRAFT — written from what the site actually collects. Have it reviewed before relying on it legally.
const sections = [
  {
    title: 'Introduction',
    paragraphs: [
      'This Privacy Policy explains how Riddhi Sree Agencies ("ALEOS", "we", "us", or "our") collects, uses, stores and shares personal information when you use the ALEOS web application at www.aleos.co.in, whether as a Member or as a Merchant.',
      'By registering on or using the ALEOS web application, you agree to the collection and use of your information as described in this policy.',
    ],
  },
  {
    title: 'Information We Collect',
    points: [
      [
        'Members',
        'Full name, email address, mobile number, address, pincode, the referral code used to join, and the one-time passwords (OTPs) used to verify your email.',
      ],
      [
        'Merchants',
        'Business category, business name and address, licence and registration details (such as GST, FSSAI, Udyam/MSME or Shop & Establishment details), owner name and contact details, PAN and other identity details submitted for KYC, and bank account details (account holder name, account number and IFSC).',
      ],
      [
        'Activity on the platform',
        'Store transactions and bill amounts entered through ALEOS, reward points earned, redeemed or expired, referrals, wallet top-ups, reimbursement requests and their status.',
      ],
      [
        'Technical information',
        'Login session details stored in your browser so you stay signed in, and basic technical data (such as browser type and request logs) needed to run and secure the service.',
      ],
    ],
  },
  {
    title: 'How We Use Your Information',
    list: [
      'To create and manage your Member or Merchant account and verify your identity;',
      'To credit, track, redeem and expire reward points and referral rewards;',
      'To complete Merchant KYC, verify bank accounts and process wallet top-ups and reimbursements;',
      'To send OTPs, account notices and service-related messages;',
      'To detect, investigate and prevent fraud, abuse and violations of our Terms; and',
      'To comply with applicable laws, tax requirements and lawful requests from authorities.',
    ],
  },
  {
    title: 'How We Share Your Information',
    points: [
      [
        'With partner stores',
        'When you transact at a partner store, that Merchant can see the details needed to record the transaction and apply your reward points.',
      ],
      [
        'With service providers',
        'We use trusted third parties for payment processing, bank account verification, email delivery and hosting. They receive only the information needed to perform their service.',
      ],
      [
        'For legal reasons',
        'We may disclose information where required by law, court order or government authority, or to protect the rights and safety of ALEOS, our users or the public.',
      ],
    ],
    note: 'We do not sell your personal information.',
  },
  {
    title: 'Data Storage & Security',
    paragraphs: [
      'We take reasonable technical and organisational measures to protect your information against unauthorised access, loss or misuse. However, no method of transmission or storage over the internet is completely secure, and we cannot guarantee absolute security.',
    ],
  },
  {
    title: 'Data Retention',
    paragraphs: [
      'We keep your information for as long as your account is active and afterwards for as long as needed to meet legal, tax, audit and dispute-resolution obligations.',
    ],
  },
  {
    title: 'Your Rights',
    paragraphs: [
      'You may ask to access, correct or update your personal information, or request that your account be deactivated, by contacting us at the email address below. Some information may need to be kept after deactivation where the law requires it.',
    ],
  },
  {
    title: 'Changes to This Policy',
    paragraphs: [
      'We may update this Privacy Policy from time to time. The updated version will be posted on this page with a revised effective date. Continuing to use the ALEOS web application after an update means you accept the revised policy.',
    ],
  },
  {
    title: 'Governing Law',
    paragraphs: [
      'This Privacy Policy is governed by the laws of India, including the Information Technology Act, 2000 and the Digital Personal Data Protection Act, 2023, as applicable. Disputes are subject to the exclusive jurisdiction of the competent courts in Moodabidri / Mangaluru, Dakshina Kannada, Karnataka, India.',
    ],
  },
]

export default function PrivacyPolicy() {
  return (
    <TermsPage
      title="Privacy Policy — ALEOS"
      effectiveDate="December 2, 2026"
      appliesTo="All Members, Merchants and visitors of the ALEOS web application"
      sections={sections}
      contactTitle="Privacy Questions"
      contactText="For questions about this policy or your personal information"
    />
  )
}
