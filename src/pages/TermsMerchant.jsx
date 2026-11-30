import TermsPage from '../components/TermsPage'

const sections = [
  {
    title: 'Introduction & Acceptance of Terms',
    paragraphs: [
      'These Merchant Terms & Conditions ("Terms") form a legally binding agreement between Riddhi Sree Agencies, a sole proprietorship having its principal place of business at 1st Floor, SES MASTER Building, Marpady Village, Moodbidri Taluk, Dakshina Kannada, Karnataka – 574227 ("ALEOS", "we", "us", or "our"), and the business entity or retail merchant registering on the ALEOS web application ("Merchant", "you", or "your").',
      'By registering an account, completing KYC verification, using the Purchase Promotional Credits or Top up Campaign Quota facility, or displaying the ALEOS QR code at your establishment, you agree to be bound by these Terms. If you do not agree with any part of these Terms, you must not register or use the ALEOS web application.',
    ],
  },
  {
    title: 'Onboarding, KYC & Account Registration',
    points: [
      [
        'Zero-Cost Retail Onboarding',
        'Storefront registration and listing on the ALEOS web application for offline retail merchants (including Cafes, Salons, Mobile Stores, Grocery, and Apparel) are offered at ₹0 joining fee, ₹0 setup cost, and ₹0 monthly listing fee.',
      ],
      [
        'Self-Service Setup & KYC Verification',
        'Merchants can register via the ALEOS web application on their mobile or desktop browser in approximately two (2) minutes. Before activating Purchase Promotional Credits or Claim Marketing Reimbursement features, Merchants must complete business and bank KYC verification by submitting valid registration proof (such as GST Certificate, Udyam/MSME Certificate, or Shop & Establishment Certificate), proprietor PAN details, and bank account verification matching the registered business name.',
      ],
      [
        'Accuracy of Information',
        'You warrant that all business, store, tax, and bank details provided during registration and KYC are true, accurate, and kept current.',
      ],
    ],
  },
  {
    title: 'Custom Offer Percentage, Margin Control & Modification Fee',
    points: [
      [
        'Merchant Autonomy',
        "You have independent control over setting your store's initial promotional reward percentage (typically ranging from 2% to 20% or higher) based on your commercial margins.",
      ],
      [
        'Binding Campaign Rates',
        "The active reward percentage configured in your ALEOS Seller Dashboard on the web application at the time a customer completes a verified transaction applies to that transaction's eligible gross bill amount.",
      ],
      [
        'Campaign Modification Fee (100 Credits per Edit)',
        'While initial reward percentage configuration at onboarding is free, each subsequent edit or modification to your active reward percentage will incur a platform configuration fee of 100 Promotional Credits (Pts), deducted automatically from your Available Promotional Credits upon saving the updated rate. Updated percentages take effect immediately for subsequent transactions.',
      ],
    ],
  },
  {
    title: 'Prepaid B2B Promotional Campaign Credits, RBI/PPI Compliance & Reimbursements',
    points: [
      [
        'Prepaid B2B Marketing Credits (Non-PPI Structure)',
        'To fund promotional customer loyalty discounts and referral rewards, Merchants use the Purchase Promotional Credits / Top up Campaign Quota feature in Indian Rupees (INR) through our authorized payment gateway. Available Promotional Credits represent strictly an advance B2B SaaS and promotional marketing service budget—not a deposit, stored-value account, current/savings balance, or Prepaid Payment Instrument (PPI) under Reserve Bank of India (RBI) guidelines—and carry zero interest or financial return.',
      ],
      [
        'Closed-Loop Non-Cash Reward Structure',
        'ALEOS Reward Points / Partner Store Discount Credits issued through the ALEOS web application are strictly non-cash, non-transferable promotional discount units redeemable solely when customers select Apply Reward Points for Instant Discount on eligible purchases at participating ALEOS partner stores. End consumers cannot convert ALEOS Reward Points into cash, bank balances, UPI transfers, or peer-to-peer money transfers.',
      ],
      [
        '60-Day Customer Reward Point Validity',
        'ALEOS Reward Points / Partner Store Discount Credits issued to customers from your promotional campaign are valid for sixty (60) days from the date of issuance, displayed on the web application under the notice "Promotional Credit Valid Until [DD/MM/YYYY]". Points unredeemed by the customer within 60 days automatically lapse upon expiry.',
      ],
      [
        'Initial 3-Month Campaign Period',
        'To support active merchant customer engagement and loyalty campaigns, a Merchant may submit their first Settle Promotional Rebate / Claim Marketing Reimbursement request for unutilized Available Promotional Credits only after completing three (3) months (90 days) from the date of their initial credit top-up on the ALEOS web application.',
      ],
      [
        'Minimum Threshold & Maximum Settlement Limit (₹10,000 to ₹15,000)',
        'After completing the initial 3-month period, Claim Marketing Reimbursement requests are accepted only when the Available Promotional Credits balance is above ₹10,000 (Rupees Ten Thousand), subject to a maximum settlement cap of ₹15,000 (Rupees Fifteen Thousand) per settlement window/day per registered business account. Balances of ₹10,000 or below must be utilized toward active promotional campaigns on the web application.',
      ],
      [
        'Platform Settlement & Audit Fee (5% + GST)',
        'Every approved Settle Promotional Rebate / Claim Marketing Reimbursement request for unutilized Available Promotional Credits is subject to a 5% Platform Settlement & Audit Fee (plus applicable GST) deducted from the gross refundable amount to cover reconciliation, audit review, and banking processing costs.',
      ],
      [
        'Strict Request Window, Settlement Schedule & Source-Account Rule',
        'Eligible Claim Marketing Reimbursement requests are accepted only on Monday, Wednesday, and Friday between 10:00 AM and 6:00 PM IST on the web application. The reimbursement request facility remains closed outside these designated days and hours, and no reimbursements are processed on other days. Requests submitted within an active window are reconciled and disbursed on the same working day or the next working day via NEFT/IMPS (excluding bank holidays), strictly back to the same KYC-verified business bank account registered by the Merchant.',
      ],
    ],
  },
  {
    title: 'Reward Point Issuance, Fee Split & Disbursement Limits',
    points: [
      [
        'Pay-Only-On-Sale Model',
        'ALEOS does not charge a fixed monthly maintenance fee to standard retail storefront merchants. Platform service fees apply upon verified transactions and point issuances (alongside applicable campaign modification fees under Section 3).',
      ],
      [
        'Promotional Reward Allocation',
        'When a customer completes a qualifying transaction and earns ALEOS Reward Points under your active offer percentage, the allocated reward pool is distributed as follows:',
      ],
    ],
    list: [
      '70% to Customer Reward Balance: Credited to the purchasing customer as ALEOS Reward Points / Partner Store Discount Credits redeemable only when choosing Apply Reward Points for Instant Discount on future purchases at participating ALEOS partner stores.',
      '10% to Referral Rewards Pool ("Invite Friends & Unlock Shopping Rewards"): Credited as promotional rewards to the referring member or merchant. New customers who onboard onto the ALEOS web application via your store QR code are attributed to your store, crediting this 10% allocation back to your Available Promotional Credits.',
      '20% ALEOS Platform Service Fee: Retained by ALEOS as a B2B SaaS and marketing facilitation fee upon point issuance (plus applicable GST, where applicable). Where no referrer is attached to the transaction, the unallocated 10% referral share is retained by ALEOS (30% total platform fee).',
    ],
    after: [
      [
        'Scheduled Settlement Windows & ₹15,000 Disbursement Cap',
        "Requests via Settle Promotional Rebate / Claim Marketing Reimbursement can be initiated only during the Monday, Wednesday, and Friday (10:00 AM – 6:00 PM IST) window and remain closed at all other times. Approved net reimbursement amounts (for requests above ₹10,000 and capped at ₹15,000 per settlement day, after deducting the 5% + GST Platform Settlement & Audit Fee) are disbursed to the Merchant's KYC-verified business bank account on the 3 working day via NEFT/IMPS (excluding bank holidays). Any remaining eligible balance above ₹15,000 may be claimed in subsequent scheduled windows.",
      ],
      [
        'Real-Time Ledger Transparency',
        'All Purchase Promotional Credits transactions, campaign modification deductions, ALEOS Reward Points issuances, platform fees, Platform Settlement & Audit Fee deductions, and payout statuses are displayed in real time on your ALEOS Seller Dashboard in the web application.',
      ],
    ],
  },
  {
    title: 'Non-Retail Tiered Subscriptions & B2B Listing Fees',
    paragraphs: [
      'While retail storefront registration on the web application is free, specialized service providers, B2B businesses, and event promoters are subject to the following fixed B2B SaaS/listing fees (exclusive of applicable GST):',
    ],
    table: {
      head: ['Category / Service Type', 'Target Entities', 'Fee / Billing Model'],
      rows: [
        [
          'Local Service Professionals',
          'Plumbers, Electricians, Dentists, Salons-on-call',
          '₹199 + tax / month (fixed subscription)',
        ],
        ['Events & Expos', 'Event Organizers, Local Promoters', '₹1,999 + tax / event listing fee'],
        ['Job Postings', 'Local Stores & Businesses hiring staff', '₹49 + tax / job post micro-fee'],
        ['Manufacturers', 'B2B Product Suppliers & Producers', '₹1,999 + tax / month subscription'],
        ['Distributors', 'Regional Wholesale Distributors', '₹1,499 + tax / month subscription'],
        ['Dealers', 'Authorized Brand Dealers', '₹999 + tax / month subscription'],
      ],
    },
    note: 'Subscription and listing fees are non-refundable once the listing or billing period is activated.',
  },
  {
    title: 'Merchant Obligations & In-Store Conduct',
    points: [
      [
        'Display of QR Standee',
        'The Merchant agrees to display the official ALEOS QR standee or counter code prominently at the billing counter.',
      ],
      [
        'Honoring Promotional Discounts',
        'The Merchant must honor valid customer redemptions when customers select Apply Reward Points for Instant Discount through the ALEOS web application and must not add surcharges or inflate prices solely because a customer uses ALEOS.',
      ],
      [
        'Product, Invoicing & Tax Responsibility',
        'The Merchant is solely responsible for the quality, safety, legality, billing/invoicing, and applicable GST compliance of goods and services sold at its premises.',
      ],
    ],
  },
  {
    title: 'Fraud Prevention & Account Misuse',
    points: [
      [
        'Zero Tolerance for Abuse',
        'Fake or non-genuine transactions, artificial bill inflation, circular/self-referral loops, or manipulation of ALEOS Reward Points or Available Promotional Credits are strictly prohibited.',
      ],
      [
        'Audit & Suspension',
        'ALEOS may audit transaction activity on the web application, place temporary holds on disputed Available Promotional Credits during review, and suspend or terminate accounts involved in fraud, KYC misrepresentation, or violation of these Terms.',
      ],
    ],
  },
  {
    title: 'Cancellation & Termination',
    points: [
      [
        'No Lock-In for Storefront Listing',
        'Retail merchants may deactivate their storefront listing on the web application at any time without exit penalties, subject to honoring previously issued ALEOS Reward Points redemptions and following the rules in Section 4 for any unutilized Available Promotional Credits.',
      ],
      [
        'Termination by ALEOS',
        'ALEOS may suspend or terminate a Merchant account for breach of these Terms, regulatory or legal requirements, or prolonged inactivity.',
      ],
    ],
  },
  {
    title: 'Limitation of Liability',
    paragraphs: [
      'ALEOS provides a B2B technology, discovery, and promotional marketing web application. ALEOS is not a bank, payment aggregator, or financial institution, and is not liable for store-level product or service disputes, direct payment failures between customers and merchants, or indirect or consequential damages to the extent permitted by applicable law.',
    ],
  },
  {
    title: 'Governing Law & Dispute Resolution',
    paragraphs: [
      'These Terms are governed by the laws of India. Any dispute arising out of or relating to these Terms or the ALEOS web application shall be subject to the exclusive jurisdiction of the competent courts in Moodabidri / Mangaluru, Dakshina Kannada, Karnataka, India.',
    ],
  },
]

export default function TermsMerchant() {
  return (
    <TermsPage
      title="Merchant Terms & Conditions — ALEOS"
      effectiveDate="November 27, 2026"
      provider="Riddhi Sree Agencies (www.aleos.co.in)"
      appliesTo={'Business entities and retail merchants registering on the ALEOS web application ("Merchant", "you", or "your")'}
      sections={sections}
      contactTitle="Contact & Merchant Support"
      contactText="For onboarding support, terms clarification, or technical assistance"
    />
  )
}
