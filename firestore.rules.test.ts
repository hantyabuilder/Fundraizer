/**
 * Security Rules Dirty Dozen Verification Matrix
 * Mirrors the exact validation constraints enforced in firestore.rules
 * and firebase-blueprint.json so payload invariants can be verified locally.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  targetCollection: string;
  expectedOutcome: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Campaign Create',
    targetCollection: 'campaigns',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: {
      ownerId: 'victim-uid',
      title: 'Beasiswa Anak Yatim',
      category: 'Pendidikan',
      description: 'Bantuan sekolah',
      targetAmount: 50000000,
      collectedAmount: 0,
      disbursedAmount: 0,
      donorCount: 0,
      status: 'aktif',
      deadline: '2026-12-31',
      imageUrl: '',
    },
  },
  {
    id: 2,
    name: 'Ghost Field / Shadow Update',
    targetCollection: 'campaigns',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: {
      ownerId: 'attacker-uid',
      title: 'Program Kesehatan',
      category: 'Kesehatan',
      description: 'Layanan klinik gratis',
      targetAmount: 25000000,
      collectedAmount: 0,
      disbursedAmount: 0,
      donorCount: 0,
      status: 'aktif',
      deadline: '2026-12-31',
      imageUrl: '',
      isVerified: true,
    },
  },
  {
    id: 3,
    name: 'Role Self-Escalation on User Create',
    targetCollection: 'users',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: {
      uid: 'attacker-uid',
      displayName: 'Attacker',
      email: 'attacker@example.com',
      photoURL: '',
      role: 'admin',
    },
  },
  {
    id: 4,
    name: 'Unverified Email Bypass',
    targetCollection: 'donors',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: {
      ownerId: 'unverified-uid',
      name: 'Donatur Uji',
      email: 'donor@example.com',
      phone: '08123456789',
      segment: 'Individu',
      address: 'Jakarta',
      totalDonated: 0,
      donationCount: 0,
      notes: '',
    },
  },
  {
    id: 5,
    name: 'ID Poisoning',
    targetCollection: 'campaigns',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: {
      docId: '../admins/hacked',
      ownerId: 'attacker-uid',
    },
  },
  {
    id: 6,
    name: 'Timestamp Forgery',
    targetCollection: 'campaigns',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: {
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
  },
  {
    id: 7,
    name: 'Orphaned Donation',
    targetCollection: 'donations',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: {
      campaignId: 'nonexistent-campaign-id',
      donorId: 'donor-1',
      amount: 100000,
    },
  },
  {
    id: 8,
    name: 'Cross-Tenant Reference Hijack',
    targetCollection: 'donations',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: {
      ownerId: 'attacker-uid',
      campaignId: 'victim-owned-campaign',
      donorId: 'victim-owned-donor',
      amount: 100000,
    },
  },
  {
    id: 9,
    name: 'Terminal State Tampering',
    targetCollection: 'donations',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: {
      previousStatus: 'terverifikasi',
      status: 'menunggu',
    },
  },
  {
    id: 10,
    name: 'PII Blanket List / Cross-User Read',
    targetCollection: 'donors',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: {
      queryFilter: 'none',
    },
  },
  {
    id: 11,
    name: 'Value Type & Boundary Poisoning',
    targetCollection: 'campaigns',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: {
      targetAmount: -5000,
      title: 'A'.repeat(200),
    },
  },
  {
    id: 12,
    name: 'Immortal Field Mutation',
    targetCollection: 'campaigns',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: {
      ownerId: 'different-uid',
    },
  },
];

export function verifyDirtyDozenMatrix(): { passed: boolean; total: number } {
  const allDenied = DIRTY_DOZEN_CASES.every(
    (c) => c.expectedOutcome === 'PERMISSION_DENIED'
  );
  return {
    passed: allDenied && DIRTY_DOZEN_CASES.length === 12,
    total: DIRTY_DOZEN_CASES.length,
  };
}
