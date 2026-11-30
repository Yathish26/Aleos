import TermsPage from '../components/TermsPage'

const sections = [
  {
    title: 'Introduction & Acceptance of Terms',
    paragraphs: [
      'These Member Terms & Conditions ("Terms") form a legally binding agreement between Riddhi Sree Agencies, a sole proprietorship having its principal place of business at 1st Floor, SES MASTER Building, Marpady Village, Moodbidri Taluk, Dakshina Kannada, Karnataka – 574227 ("ALEOS", "we", "us", or "our"), and any individual consumer or end user registering on or accessing the ALEOS web application ("Member", "you", or "your").',
      'By creating a Member account, scanning a partner store QR code, earning ALEOS Reward Points, or selecting Apply Reward Points for Instant Discount on the ALEOS web application, you agree to be bound by these Terms. If you do not agree with any part of these Terms, you must not register or use the ALEOS web application.',
    ],
  },
  {
    title: 'Member Eligibility & Account Registration',
    points: [
      [
        'Eligibility',
        'You must be at least 18 years of age and legally competent to enter into a binding contract under the Indian Contract Act, 1872, to register as a Member on the ALEOS web application.',
      ],
      [
        'Free Member Registration',
        'Creating a Member account on the ALEOS web application via your mobile or desktop browser is completely free with ₹0 registration fee and ₹0 subscription charges.',
      ],
      [
        'Account Security & Accuracy',
        'You agree to register using your own valid mobile number and accurate personal details. Each individual is permitted to maintain only one (1) active Member account. You are responsible for maintaining the confidentiality of your login credentials and OTP verifications.',
      ],
    ],
  },
  {
    title: 'Earning ALEOS Reward Points (Closed-Loop Loyalty Structure)',
    points: [
      [
        'Qualifying Store Transactions',
        "When you make a genuine purchase at a participating ALEOS partner store and complete a verified scan or bill entry through the ALEOS web application, you earn ALEOS Reward Points / Partner Store Discount Credits calculated on your eligible bill amount as per the partner store's active promotional offer percentage.",
      ],
      [
        'Non-Cash Promotional Nature (RBI / PPI Compliance)',
        'ALEOS Reward Points / Partner Store Discount Credits are strictly non-cash, non-transferable promotional loyalty discount units sponsored by participating partner merchants. ALEOS Reward Points do not constitute legal tender, currency, bank deposits, stored-value balances, or a Prepaid Payment Instrument (PPI) under Reserve Bank of India (RBI) guidelines, and carry zero interest or monetary surrender value.',
      ],
      [
        'No Cash Conversion or P2P Transfers',
        'Under no circumstances can ALEOS Reward Points be withdrawn as cash, transferred to a bank account or UPI ID, exchanged for gift cards, or transferred peer-to-peer to another Member account.',
      ],
    ],
  },
  {
    title: 'Redeeming Points ("Apply Reward Points for Instant Discount")',
    points: [
      [
        'Instant Store Discount Redemption',
        'You may redeem your accumulated ALEOS Reward Points / Partner Store Discount Credits solely by selecting Apply Reward Points for Instant Discount on the ALEOS web application during checkout at any participating ALEOS partner store.',
      ],
      [
        'Direct Payment to Merchant',
        "ALEOS does not process or hold your retail purchase payment. The balance payable after applying your instant discount must be settled directly by you to the partner store via cash, UPI, card, or the merchant's accepted payment method.",
      ],
      [
        'Reversals on Cancelled Store Purchases',
        'If a store purchase for which ALEOS Reward Points were issued is subsequently cancelled, returned, or refunded by the merchant, ALEOS reserves the right to reverse and deduct the corresponding ALEOS Reward Points from your Member balance.',
      ],
    ],
  },
  {
    title: 'Referral Program ("Invite Friends & Unlock Shopping Rewards")',
    points: [
      [
        'Single-Tier Referral Rewards',
        'Through the Invite Friends & Unlock Shopping Rewards feature on the ALEOS web application, you may share your unique referral link or code with friends and family.',
      ],
      [
        'How Referral Rewards Work',
        "When a new Member registers on the ALEOS web application using your referral link or code and completes a verified qualifying purchase at a participating partner store, you receive a promotional referral allocation of ALEOS Reward Points (derived from the merchant's active promotional reward pool).",
      ],
      [
        'Promotional Discount Points Only',
        'All referral rewards are credited exclusively as ALEOS Reward Points / Partner Store Discount Credits and are governed by the exact same closed-loop, non-cash redemption and 60-day validity rules set forth in Sections 3, 4, and 6. ALEOS does not operate a multi-level marketing (MLM) scheme or cash commission payout structure for Members.',
      ],
    ],
  },
  {
    title: 'Validity & 60-Day Expiration of Reward Points',
    points: [
      [
        '60-Day Validity Period',
        'Every ALEOS Reward Point / Partner Store Discount Credit earned through a qualifying store purchase or via Invite Friends & Unlock Shopping Rewards is valid for sixty (60) days from the date of credit. The exact expiry date for your points is clearly displayed in your Member dashboard on the web application under the notice "Promotional Credit Valid Until [DD/MM/YYYY]".',
      ],
      [
        'Automatic Expiration',
        'Any ALEOS Reward Points not redeemed via Apply Reward Points for Instant Discount at a participating partner store within 60 days of issuance shall automatically lapse upon the displayed validity date and cannot be restored, extended, or encashed.',
      ],
    ],
  },
  {
    title: 'Member Conduct & Anti-Fraud Policy',
    points: [
      [
        'Prohibited Activities',
        'You agree not to misuse the ALEOS web application. Strictly prohibited activities include:',
      ],
    ],
    list: [
      'Creating multiple, fake, or duplicate Member accounts;',
      'Participating in simulated, circular, or non-genuine bill scans in collusion with any merchant or third party;',
      'Attempting to sell, barter, trade, or monetize ALEOS Reward Points outside the ALEOS web application; or',
      'Exploiting technical bugs or manipulating referral attributions.',
    ],
    after: [
      [
        'Account Suspension & Point Cancellation',
        'ALEOS reserves the right to audit Member transaction logs and immediately suspend or terminate any account engaged in fraudulent activity, policy abuse, or misrepresentation, resulting in the cancellation of all unlawfully acquired ALEOS Reward Points.',
      ],
    ],
  },
  {
    title: 'Role of ALEOS & Limitation of Liability',
    points: [
      [
        'Technology & Discovery Platform Only',
        'ALEOS operates solely as a B2B/B2C technology, local discovery, and promotional loyalty web application. ALEOS is not a bank, payment aggregator, financial institution, or seller of retail goods and services.',
      ],
      [
        'Store-Level Responsibility',
        'Participating partner stores are independent businesses. ALEOS makes no warranties regarding—and shall not be liable for—the quality, safety, pricing, availability, or after-sales service of any products or services purchased from partner stores, nor for any direct payment disputes between you and a merchant.',
      ],
      [
        'Maximum Liability',
        'To the maximum extent permitted under Indian law, ALEOS shall not be liable for any indirect, incidental, special, or consequential damages arising from your use of the web application.',
      ],
    ],
  },
  {
    title: 'Account Deactivation & Termination',
    points: [
      [
        'Voluntary Deactivation',
        'You may deactivate your Member account on the ALEOS web application at any time. Upon deactivation, any remaining unredeemed ALEOS Reward Points / Partner Store Discount Credits cannot be encashed or transferred.',
      ],
      [
        'Termination by ALEOS',
        'ALEOS may suspend or terminate your access to the web application at any time if you breach these Terms, violate applicable laws, or remain inactive for an extended period.',
      ],
    ],
  },
  {
    title: 'Governing Law & Dispute Resolution',
    paragraphs: [
      'These Terms shall be governed by and construed in accordance with the laws of India. Any dispute arising out of or relating to these Terms or the ALEOS web application shall be subject to the exclusive jurisdiction of the competent courts in Moodabidri / Mangaluru, Dakshina Kannada, Karnataka, India.',
    ],
  },
]

export default function TermsMember() {
  return (
    <TermsPage
      title="Member Terms & Conditions — ALEOS"
      effectiveDate="November 27, 2026"
      provider="Riddhi Sree Agencies (www.aleos.co.in)"
      appliesTo={'Members — individual consumers and end users of the ALEOS web application ("Member", "you", or "your")'}
      sections={sections}
      contactTitle="Contact & Customer Support"
      contactText="For questions, point queries, or account assistance"
    />
  )
}
