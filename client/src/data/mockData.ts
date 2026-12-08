import type {
  ItemReport,
  MatchCandidate,
  NotificationItem,
  RecoveryRecord,
  VerificationSession
} from '@/types/domain';

/**
 * Clearly labelled demo preview data used ONLY when live AI matching (Prompt 04)
 * or authenticated user records are unavailable. Never presented as real MongoDB data.
 */

export const DEMO_PLATFORM_STATS = [
  { label: 'Demo Match Precision', value: '94.2%', note: 'Demo benchmark' },
  { label: 'Avg. Triage Latency', value: '1.8s', note: 'Demo benchmark' },
  { label: 'Verification Gate', value: '100%', note: 'Zero auto-approvals' },
  { label: 'Photo-Optional Support', value: 'Text + Img', note: 'Multimodal design' }
];

export const DEMO_LOST_REPORTS: ItemReport[] = [
  {
    _id: 'demo-lost-1',
    userId: 'demo-user',
    reportType: 'lost',
    itemName: 'Matte Black Sony WH-1000XM5 Headphones',
    category: 'Electronics',
    description:
      'Left inside a dark charcoal fabric hard case near the Central Library third-floor study pods. No photo available from before the loss.',
    dateReported: '2026-12-05T14:30:00.000Z',
    approximateTime: '2:30 PM',
    location: 'Central Library, 3rd Floor Study Pods',
    distinctiveCharacteristics: [
      'Small cyan geometric sticker inside left earcup rim',
      'USB-C braided cable tucked in mesh pouch',
      'Light scuff on right hinge'
    ],
    status: 'potential_match',
    createdAt: '2026-12-05T15:10:00.000Z',
    updatedAt: '2026-12-05T15:10:00.000Z',
    isDemo: true
  },
  {
    _id: 'demo-lost-2',
    userId: 'demo-user',
    reportType: 'lost',
    itemName: 'Tan Leather Bifold Wallet',
    category: 'Wallet & Keys',
    description:
      'Slim vegetable-tanned leather wallet dropped near Metro Station Gate B turnstiles during evening commute.',
    dateReported: '2026-12-04T18:45:00.000Z',
    approximateTime: '6:45 PM',
    location: 'Metro Station Gate B',
    distinctiveCharacteristics: [
      'Embossed initials M.R. on interior flap',
      'Contains blue transit card and brass locker key'
    ],
    status: 'verification_pending',
    createdAt: '2026-12-04T19:15:00.000Z',
    updatedAt: '2026-12-05T09:00:00.000Z',
    isDemo: true
  }
];

export const DEMO_FOUND_REPORTS: ItemReport[] = [
  {
    _id: 'demo-found-1',
    userId: 'demo-finder',
    reportType: 'found',
    itemName: 'Wireless Over-Ear Headphones in Charcoal Case',
    category: 'Electronics',
    description:
      'Found on a desk charger near North Reading Hall. Turned in to front security desk with case zipped.',
    dateReported: '2026-12-05T16:00:00.000Z',
    approximateTime: '4:00 PM',
    location: 'Central Library, North Reading Hall',
    distinctiveCharacteristics: [
      'Dark fabric carrying case',
      'Braided cable inside',
      'Visible scuff on right metal slider'
    ],
    status: 'potential_match',
    createdAt: '2026-12-05T16:25:00.000Z',
    updatedAt: '2026-12-05T16:25:00.000Z',
    isDemo: true
  }
];

export const DEMO_MATCHES: MatchCandidate[] = [
  {
    id: 'demo-match-1',
    lostItem: {
      id: 'demo-lost-1',
      itemName: 'Matte Black Sony WH-1000XM5 Headphones',
      category: 'Electronics',
      description:
        'Left inside a dark charcoal fabric hard case near Central Library 3rd floor study pods. Text-only report without photograph.',
      date: '2026-12-05T14:30:00.000Z',
      location: 'Central Library, 3rd Floor Study Pods',
      distinctiveCharacteristics: [
        'Dark charcoal fabric hard case',
        'Light scuff on right hinge',
        'Braided USB-C cable inside mesh pouch'
      ]
    },
    foundItem: {
      id: 'demo-found-1',
      itemName: 'Black Over-Ear ANC Headphones in Case',
      category: 'Electronics',
      description:
        'Found near Central Library North Reading Hall desk chargers. Charcoal zip case containing matte black headphones.',
      date: '2026-12-05T16:00:00.000Z',
      location: 'Central Library, North Reading Hall',
      distinctiveCharacteristics: [
        'Charcoal fabric zip case',
        'Scuff on right metal slider',
        'Braided USB-C cable inside'
      ]
    },
    matchScore: 91,
    proximityKm: 0.2,
    matchingReasons: [
      'Text-to-text match across headphone model silhouette and charcoal case',
      'Same building complex within 90-minute temporal window',
      'Shared right-side hinge scuff and braided USB-C cable clue'
    ],
    differencesAndUncertainties: [
      'Lost report was submitted without a photograph (text-only report)',
      'Exact floor differs between study pods (3rd floor) and North Reading Hall',
      'Inner earcup sticker detail held back for ownership verification'
    ],
    explanation:
      'Demo Match Explanation (Pre-Gemini Preview): High semantic overlap in protective case texture, cable accessory, and micro-wear location within 200m and 90 minutes. Ownership verification is required before handover.',
    matchStatus: 'pending_review',
    createdAt: '2026-12-05T16:30:00.000Z',
    isDemo: true
  },
  {
    id: 'demo-match-2',
    lostItem: {
      id: 'demo-lost-2',
      itemName: 'Tan Leather Bifold Wallet',
      category: 'Wallet & Keys',
      description: 'Slim tan leather wallet dropped near Metro Station Gate B.',
      date: '2026-12-04T18:45:00.000Z',
      location: 'Metro Station Gate B',
      distinctiveCharacteristics: ['Tan leather bifold', 'Blue transit card inside']
    },
    foundItem: {
      id: 'demo-found-2',
      itemName: 'Brown Leather Card Wallet',
      category: 'Wallet & Keys',
      description: 'Picked up near Metro concourse ticket kiosk and handed to station attendant.',
      date: '2026-12-04T19:20:00.000Z',
      location: 'Metro Concourse Ticket Kiosk',
      distinctiveCharacteristics: ['Leather bifold', 'Contains transit pass and small key']
    },
    matchScore: 84,
    proximityKm: 0.4,
    matchingReasons: [
      'Matching wallet form factor and tan/brown leather description',
      'Found 35 minutes after reported loss within 400m transit corridor',
      'Contains transit card and key accessory'
    ],
    differencesAndUncertainties: [
      'Color described as tan vs. brown under indoor station lighting',
      'Embossed initials and key details require verification confirmation'
    ],
    explanation:
      'Demo Match Explanation (Pre-Gemini Preview): Strong spatiotemporal correlation inside the Metro transit hub with matching accessory items. Hidden monogram detail withheld for challenge verification.',
    matchStatus: 'verification_started',
    createdAt: '2026-12-04T20:00:00.000Z',
    isDemo: true
  },
  {
    id: 'demo-match-3',
    lostItem: {
      id: 'demo-lost-3',
      itemName: 'Silver Stainless Insulated Water Bottle & Keychain',
      category: 'Accessories',
      description: '750ml brushed silver bottle with a carabiner clipped to the lid.',
      date: '2026-12-02T11:00:00.000Z',
      location: 'Engineering Quad Bench',
      distinctiveCharacteristics: ['Brushed silver 750ml', 'Blue anodized carabiner']
    },
    foundItem: {
      id: 'demo-found-3',
      itemName: 'Metal Thermos Bottle with Carabiner Clip',
      category: 'Accessories',
      description: 'Left on outdoor stone bench near Engineering Atrium entrance.',
      date: '2026-12-02T13:15:00.000Z',
      location: 'Engineering Atrium Entrance',
      distinctiveCharacteristics: ['Silver stainless bottle', 'Clipped carabiner on cap']
    },
    matchScore: 76,
    proximityKm: 0.1,
    matchingReasons: [
      'Category, material, and carabiner attachment match',
      'Same campus quad within 100m radius'
    ],
    differencesAndUncertainties: [
      'No brand logo specified in found report',
      'Carabiner color not stated by finder'
    ],
    explanation:
      'Demo Match Explanation (Pre-Gemini Preview): Moderate confidence match based on spatial proximity and accessory attachment. Requires verification of carabiner color and base sticker.',
    matchStatus: 'pending_review',
    createdAt: '2026-12-02T14:00:00.000Z',
    isDemo: true
  }
];

export const DEMO_VERIFICATIONS: Record<string, VerificationSession> = {
  'demo-match-1': {
    id: 'demo-verify-1',
    matchId: 'demo-match-1',
    itemName: 'Matte Black Sony WH-1000XM5 Headphones',
    questions: [
      {
        id: 'q1',
        prompt: 'What sticker or hidden marking is placed inside the earcup or headband rim?',
        hint: 'Think about custom identifiers only the owner would know.'
      },
      {
        id: 'q2',
        prompt: 'What specific cable or adapter is stored inside the interior mesh pocket?'
      },
      {
        id: 'q3',
        prompt: 'Which side of the headband slider has a minor cosmetic scuff?'
      }
    ],
    submittedAnswers: [],
    verificationStatus: 'pending',
    updatedAt: '2026-12-05T16:35:00.000Z',
    isDemo: true
  },
  'demo-match-2': {
    id: 'demo-verify-2',
    matchId: 'demo-match-2',
    itemName: 'Tan Leather Bifold Wallet',
    questions: [
      {
        id: 'q1',
        prompt: 'What initials are embossed on the interior leather flap?'
      },
      {
        id: 'q2',
        prompt: 'Besides the transit card, what small metal object is tucked in the coin/side slot?'
      }
    ],
    submittedAnswers: [
      { questionId: 'q1', answer: 'M.R.' },
      { questionId: 'q2', answer: 'Brass locker key' }
    ],
    verificationStatus: 'approved',
    reviewerNotes: 'Demo preview: Hidden initials and locker key confirmed.',
    updatedAt: '2026-12-05T10:15:00.000Z',
    isDemo: true
  }
};

export const DEMO_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'demo-notif-1',
    type: 'potential_match',
    title: 'Potential Match Found (91% Similarity)',
    message:
      'A found headphones report near Central Library North Reading Hall shares strong traits with your text-only lost report. Ownership verification is required.',
    relatedReportOrMatchId: 'demo-match-1',
    isRead: false,
    createdAt: '2026-12-05T16:32:00.000Z',
    isDemo: true
  },
  {
    id: 'demo-notif-2',
    type: 'verification_update',
    title: 'Ownership Verification Approved (Demo)',
    message:
      'Your verification responses for "Tan Leather Bifold Wallet" were approved. You may now schedule handover.',
    relatedReportOrMatchId: 'demo-match-2',
    isRead: false,
    createdAt: '2026-12-05T10:16:00.000Z',
    isDemo: true
  },
  {
    id: 'demo-notif-3',
    type: 'recovery_update',
    title: 'Safe Handover Window Ready',
    message:
      'Metro Station Lost & Found Desk is available between 9:00 AM and 7:00 PM for verified recovery coordination.',
    relatedReportOrMatchId: 'demo-match-2',
    isRead: true,
    createdAt: '2026-12-05T11:00:00.000Z',
    isDemo: true
  }
];

export const DEMO_RECOVERIES: RecoveryRecord[] = [
  {
    id: 'demo-recovery-2',
    matchId: 'demo-match-2',
    itemName: 'Tan Leather Bifold Wallet',
    recoveryStatus: 'approved',
    handoverLocation: 'Metro Station Gate B — Attendant Desk',
    proposedHandoverDate: '2026-12-09T17:30',
    coordinationNotes: 'Bring government photo ID matching verified cardholder details.',
    ownerConfirmed: false,
    finderConfirmed: false,
    contactRelayLabel: 'Protected Case Relay #M-204 (Personal contact masked until handover)',
    updatedAt: '2026-12-05T10:20:00.000Z',
    isDemo: true
  }
];
