import {
  collection,
  deleteDoc,
  doc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  assertValidDateStr,
  clampString,
  generateCode,
  sanitizePositiveNumber,
  SCHEMA_LIMITS,
} from '../lib/validation';
import type {
  AdGrantAccount,
  AdGrantCampaign,
  AdGrantCampaignStatus,
  Campaign,
  CampaignCategory,
  CampaignStatus,
  Disbursement,
  DisbursementStatus,
  Donation,
  DonationStatus,
  Donor,
  DonorSegment,
  PaymentMethod,
  ProgramCategory,
  WorkspaceSetting,
} from '../types/fundraising';
import type { GoogleAdsSyncPayload } from './googleAdsService';

export const GENERATED_CAMPAIGN_IMAGES = [
  '/src/assets/images/campaign_education_school_1797652028157.jpg',
  '/src/assets/images/campaign_clean_water_1797652027956.jpg',
  '/src/assets/images/campaign_clinic_health_1797652028774.jpg',
] as const;

export function subscribeWorkspaceData(
  uid: string,
  isAdmin: boolean,
  callbacks: {
    onCampaigns: (items: Campaign[]) => void;
    onDonors: (items: Donor[]) => void;
    onDonations: (items: Donation[]) => void;
    onDisbursements: (items: Disbursement[]) => void;
    onSettings: (settings: WorkspaceSetting | null) => void;
    onAdGrantAccounts: (items: AdGrantAccount[]) => void;
    onAdGrantCampaigns: (items: AdGrantCampaign[]) => void;
  }
): () => void {
  const scopeConstraints: QueryConstraint[] = isAdmin
    ? [limit(100)]
    : [where('ownerId', '==', uid), limit(100)];

  const unsubCampaigns = onSnapshot(
    query(collection(db, 'campaigns'), ...scopeConstraints),
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Campaign, 'id'>) }))
        .sort((a, b) => (a.deadline > b.deadline ? 1 : -1));
      callbacks.onCampaigns(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'campaigns')
  );

  const unsubDonors = onSnapshot(
    query(collection(db, 'donors'), ...scopeConstraints),
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Donor, 'id'>) }))
        .sort((a, b) => b.totalDonated - a.totalDonated);
      callbacks.onDonors(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'donors')
  );

  const unsubDonations = onSnapshot(
    query(collection(db, 'donations'), ...scopeConstraints),
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Donation, 'id'>) }))
        .sort((a, b) => (b.donationDate > a.donationDate ? 1 : -1));
      callbacks.onDonations(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'donations')
  );

  const unsubDisbursements = onSnapshot(
    query(collection(db, 'disbursements'), ...scopeConstraints),
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Disbursement, 'id'>) }))
        .sort((a, b) => (b.disbursedDate > a.disbursedDate ? 1 : -1));
      callbacks.onDisbursements(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'disbursements')
  );

  const unsubSettings = onSnapshot(
    doc(db, 'workspaceSettings', uid),
    (snap) => {
      if (snap.exists()) {
        callbacks.onSettings({
          id: snap.id,
          ...(snap.data() as Omit<WorkspaceSetting, 'id'>),
        });
      } else {
        callbacks.onSettings(null);
      }
    },
    (err) =>
      handleFirestoreError(err, OperationType.GET, `workspaceSettings/${uid}`)
  );

  const unsubAdAccounts = onSnapshot(
    query(collection(db, 'adGrantAccounts'), ...scopeConstraints),
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AdGrantAccount, 'id'>),
      }));
      callbacks.onAdGrantAccounts(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'adGrantAccounts')
  );

  const unsubAdCampaigns = onSnapshot(
    query(collection(db, 'adGrantCampaigns'), ...scopeConstraints),
    (snap) => {
      const items = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AdGrantCampaign, 'id'>),
        }))
        .sort((a, b) => b.impressions - a.impressions);
      callbacks.onAdGrantCampaigns(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'adGrantCampaigns')
  );

  return () => {
    unsubCampaigns();
    unsubDonors();
    unsubDonations();
    unsubDisbursements();
    unsubSettings();
    unsubAdAccounts();
    unsubAdCampaigns();
  };
}

// --- Campaigns CRUD ---
export async function createCampaign(
  uid: string,
  input: {
    title: string;
    category: CampaignCategory;
    description: string;
    targetAmount: number;
    status: CampaignStatus;
    deadline: string;
    imageUrl: string;
  }
): Promise<void> {
  const title = clampString(input.title, SCHEMA_LIMITS.CAMPAIGN_TITLE_MAX);
  if (title.length < SCHEMA_LIMITS.CAMPAIGN_TITLE_MIN) {
    throw new Error('Judul kampanye minimal 3 karakter.');
  }
  const description =
    clampString(input.description, SCHEMA_LIMITS.CAMPAIGN_DESC_MAX) || '-';
  const targetAmount = sanitizePositiveNumber(
    input.targetAmount,
    SCHEMA_LIMITS.MAX_TARGET
  );
  const deadline = assertValidDateStr(input.deadline, 'Batas waktu');
  const imageUrl = clampString(input.imageUrl, SCHEMA_LIMITS.IMAGE_URL_MAX);

  const ref = doc(collection(db, 'campaigns'));
  try {
    await setDoc(ref, {
      ownerId: uid,
      title,
      category: input.category,
      description,
      targetAmount,
      collectedAmount: 0,
      disbursedAmount: 0,
      donorCount: 0,
      status: input.status,
      deadline,
      imageUrl,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `campaigns/${ref.id}`);
  }
}

export async function updateCampaign(
  campaignId: string,
  input: {
    title: string;
    category: CampaignCategory;
    description: string;
    targetAmount: number;
    status: CampaignStatus;
    deadline: string;
    imageUrl: string;
  }
): Promise<void> {
  const title = clampString(input.title, SCHEMA_LIMITS.CAMPAIGN_TITLE_MAX);
  if (title.length < SCHEMA_LIMITS.CAMPAIGN_TITLE_MIN) {
    throw new Error('Judul kampanye minimal 3 karakter.');
  }
  const description =
    clampString(input.description, SCHEMA_LIMITS.CAMPAIGN_DESC_MAX) || '-';
  const targetAmount = sanitizePositiveNumber(
    input.targetAmount,
    SCHEMA_LIMITS.MAX_TARGET
  );
  const deadline = assertValidDateStr(input.deadline, 'Batas waktu');
  const imageUrl = clampString(input.imageUrl, SCHEMA_LIMITS.IMAGE_URL_MAX);

  try {
    await updateDoc(doc(db, 'campaigns', campaignId), {
      title,
      category: input.category,
      description,
      targetAmount,
      status: input.status,
      deadline,
      imageUrl,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `campaigns/${campaignId}`);
  }
}

export async function deleteCampaign(campaignId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'campaigns', campaignId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `campaigns/${campaignId}`);
  }
}

// --- Donors CRUD ---
export async function createDonor(
  uid: string,
  input: {
    name: string;
    email: string;
    phone: string;
    segment: DonorSegment;
    address: string;
    notes: string;
  }
): Promise<string> {
  const name = clampString(input.name, SCHEMA_LIMITS.DONOR_NAME_MAX);
  if (name.length < SCHEMA_LIMITS.DONOR_NAME_MIN) {
    throw new Error('Nama donatur minimal 2 karakter.');
  }
  const ref = doc(collection(db, 'donors'));
  try {
    await setDoc(ref, {
      ownerId: uid,
      name,
      email: clampString(input.email, SCHEMA_LIMITS.EMAIL_MAX),
      phone: clampString(input.phone, SCHEMA_LIMITS.PHONE_MAX),
      segment: input.segment,
      address: clampString(input.address, SCHEMA_LIMITS.ADDRESS_MAX),
      totalDonated: 0,
      donationCount: 0,
      notes: clampString(input.notes, SCHEMA_LIMITS.NOTES_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `donors/${ref.id}`);
  }
}

export async function updateDonor(
  donorId: string,
  input: {
    name: string;
    email: string;
    phone: string;
    segment: DonorSegment;
    address: string;
    notes: string;
  }
): Promise<void> {
  const name = clampString(input.name, SCHEMA_LIMITS.DONOR_NAME_MAX);
  if (name.length < SCHEMA_LIMITS.DONOR_NAME_MIN) {
    throw new Error('Nama donatur minimal 2 karakter.');
  }
  try {
    await updateDoc(doc(db, 'donors', donorId), {
      name,
      email: clampString(input.email, SCHEMA_LIMITS.EMAIL_MAX),
      phone: clampString(input.phone, SCHEMA_LIMITS.PHONE_MAX),
      segment: input.segment,
      address: clampString(input.address, SCHEMA_LIMITS.ADDRESS_MAX),
      notes: clampString(input.notes, SCHEMA_LIMITS.NOTES_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `donors/${donorId}`);
  }
}

export async function deleteDonor(donorId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'donors', donorId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `donors/${donorId}`);
  }
}

// --- Donations CRUD + Atomic Batch Totals ---
export async function recordDonation(
  uid: string,
  input: {
    campaign: Campaign;
    donor: Donor;
    amount: number;
    paymentMethod: PaymentMethod;
    donationDate: string;
    status: DonationStatus;
    notes: string;
  }
): Promise<void> {
  const amount = sanitizePositiveNumber(input.amount, SCHEMA_LIMITS.MAX_AMOUNT);
  const donationDate = assertValidDateStr(input.donationDate, 'Tanggal donasi');
  const receiptCode = generateCode('DNS');
  const donationRef = doc(collection(db, 'donations'));

  const batch = writeBatch(db);
  batch.set(donationRef, {
    ownerId: uid,
    receiptCode,
    campaignId: input.campaign.id,
    campaignTitle: clampString(input.campaign.title, SCHEMA_LIMITS.CAMPAIGN_TITLE_MAX),
    donorId: input.donor.id,
    donorName: clampString(input.donor.name, SCHEMA_LIMITS.DONOR_NAME_MAX),
    amount,
    paymentMethod: input.paymentMethod,
    donationDate,
    status: input.status,
    notes: clampString(input.notes, SCHEMA_LIMITS.NOTES_MAX),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (input.status === 'terverifikasi') {
    batch.update(doc(db, 'campaigns', input.campaign.id), {
      collectedAmount: increment(amount),
      donorCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'donors', input.donor.id), {
      totalDonated: increment(amount),
      donationCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `donations/${donationRef.id}`);
  }
}

export async function updateDonationStatus(
  donation: Donation,
  newStatus: DonationStatus,
  notes?: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'donations', donation.id), {
    status: newStatus,
    notes: clampString(notes ?? donation.notes, SCHEMA_LIMITS.NOTES_MAX),
    updatedAt: serverTimestamp(),
  });

  if (donation.status !== 'terverifikasi' && newStatus === 'terverifikasi') {
    batch.update(doc(db, 'campaigns', donation.campaignId), {
      collectedAmount: increment(donation.amount),
      donorCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'donors', donation.donorId), {
      totalDonated: increment(donation.amount),
      donationCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `donations/${donation.id}`);
  }
}

export async function deleteDonation(
  donation: Donation,
  campaign?: Campaign,
  donor?: Donor
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'donations', donation.id));

  if (donation.status === 'terverifikasi') {
    if (campaign) {
      batch.update(doc(db, 'campaigns', campaign.id), {
        collectedAmount: Math.max(0, campaign.collectedAmount - donation.amount),
        donorCount: Math.max(0, campaign.donorCount - 1),
        updatedAt: serverTimestamp(),
      });
    }
    if (donor) {
      batch.update(doc(db, 'donors', donor.id), {
        totalDonated: Math.max(0, donor.totalDonated - donation.amount),
        donationCount: Math.max(0, donor.donationCount - 1),
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `donations/${donation.id}`);
  }
}

// --- Disbursements CRUD + Atomic Campaign Sync ---
export async function createDisbursement(
  uid: string,
  input: {
    campaign: Campaign;
    recipient: string;
    programCategory: ProgramCategory;
    amount: number;
    disbursedDate: string;
    status: DisbursementStatus;
    notes: string;
  }
): Promise<void> {
  const recipient = clampString(input.recipient, SCHEMA_LIMITS.RECIPIENT_MAX);
  if (recipient.length < SCHEMA_LIMITS.RECIPIENT_MIN) {
    throw new Error('Nama penerima manfaat minimal 2 karakter.');
  }
  const amount = sanitizePositiveNumber(input.amount, SCHEMA_LIMITS.MAX_AMOUNT);
  const disbursedDate = assertValidDateStr(
    input.disbursedDate,
    'Tanggal penyaluran'
  );
  const referenceCode = generateCode('PNY');
  const disbRef = doc(collection(db, 'disbursements'));

  const batch = writeBatch(db);
  batch.set(disbRef, {
    ownerId: uid,
    referenceCode,
    campaignId: input.campaign.id,
    campaignTitle: clampString(input.campaign.title, SCHEMA_LIMITS.CAMPAIGN_TITLE_MAX),
    recipient,
    programCategory: input.programCategory,
    amount,
    disbursedDate,
    status: input.status,
    notes: clampString(input.notes, SCHEMA_LIMITS.NOTES_MAX),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (input.status === 'tersalurkan') {
    batch.update(doc(db, 'campaigns', input.campaign.id), {
      disbursedAmount: increment(amount),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.WRITE,
      `disbursements/${disbRef.id}`
    );
  }
}

export async function updateDisbursementStatus(
  disbursement: Disbursement,
  newStatus: DisbursementStatus,
  disbursedDate?: string,
  notes?: string
): Promise<void> {
  const safeDate = assertValidDateStr(
    disbursedDate ?? disbursement.disbursedDate,
    'Tanggal penyaluran'
  );
  const batch = writeBatch(db);
  batch.update(doc(db, 'disbursements', disbursement.id), {
    status: newStatus,
    disbursedDate: safeDate,
    notes: clampString(notes ?? disbursement.notes, SCHEMA_LIMITS.NOTES_MAX),
    updatedAt: serverTimestamp(),
  });

  if (
    disbursement.status !== 'tersalurkan' &&
    newStatus === 'tersalurkan'
  ) {
    batch.update(doc(db, 'campaigns', disbursement.campaignId), {
      disbursedAmount: increment(disbursement.amount),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `disbursements/${disbursement.id}`
    );
  }
}

export async function deleteDisbursement(
  disbursement: Disbursement,
  campaign?: Campaign
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'disbursements', disbursement.id));
  if (disbursement.status === 'tersalurkan' && campaign) {
    batch.update(doc(db, 'campaigns', campaign.id), {
      disbursedAmount: Math.max(0, campaign.disbursedAmount - disbursement.amount),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.DELETE,
      `disbursements/${disbursement.id}`
    );
  }
}

// --- Workspace Settings ---
export async function saveWorkspaceSettings(
  uid: string,
  existing: WorkspaceSetting | null,
  input: {
    foundationName: string;
    legalNumber: string;
    officeAddress: string;
    bankAccount: string;
  }
): Promise<void> {
  const foundationName = clampString(
    input.foundationName,
    SCHEMA_LIMITS.FOUNDATION_NAME_MAX
  );
  if (foundationName.length < SCHEMA_LIMITS.FOUNDATION_NAME_MIN) {
    throw new Error('Nama yayasan minimal 2 karakter.');
  }

  const ref = doc(db, 'workspaceSettings', uid);
  try {
    if (!existing) {
      await setDoc(ref, {
        ownerId: uid,
        foundationName,
        legalNumber: clampString(input.legalNumber, SCHEMA_LIMITS.LEGAL_NUMBER_MAX),
        officeAddress: clampString(input.officeAddress, SCHEMA_LIMITS.ADDRESS_MAX),
        bankAccount: clampString(input.bankAccount, SCHEMA_LIMITS.BANK_ACCOUNT_MAX),
        sampleSeeded: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        foundationName,
        legalNumber: clampString(input.legalNumber, SCHEMA_LIMITS.LEGAL_NUMBER_MAX),
        officeAddress: clampString(input.officeAddress, SCHEMA_LIMITS.ADDRESS_MAX),
        bankAccount: clampString(input.bankAccount, SCHEMA_LIMITS.BANK_ACCOUNT_MAX),
        sampleSeeded: existing.sampleSeeded,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.WRITE,
      `workspaceSettings/${uid}`
    );
  }
}

// --- Explicit One-Click Sample Seeding (<= 10 docs total) ---
export async function seedSampleFoundationData(
  uid: string,
  existingSettings: WorkspaceSetting | null
): Promise<void> {
  if (existingSettings?.sampleSeeded) {
    return;
  }

  const batch = writeBatch(db);

  const c1Ref = doc(collection(db, 'campaigns'));
  const c2Ref = doc(collection(db, 'campaigns'));
  const c3Ref = doc(collection(db, 'campaigns'));

  const d1Ref = doc(collection(db, 'donors'));
  const d2Ref = doc(collection(db, 'donors'));
  const d3Ref = doc(collection(db, 'donors'));

  const don1Ref = doc(collection(db, 'donations'));
  const don2Ref = doc(collection(db, 'donations'));
  const don3Ref = doc(collection(db, 'donations'));

  const disb1Ref = doc(collection(db, 'disbursements'));

  // 3 Campaigns
  batch.set(c1Ref, {
    ownerId: uid,
    title: 'Beasiswa Sekolah Dasar Pelosok Nusantara',
    category: 'Pendidikan',
    description:
      'Penyediaan perlengkapan belajar, seragam, dan biaya SPP bagi 250 siswa sekolah dasar di wilayah tertinggal.',
    targetAmount: 150_000_000,
    collectedAmount: 85_000_000,
    disbursedAmount: 42_000_000,
    donorCount: 1,
    status: 'aktif',
    deadline: '2026-12-31',
    imageUrl: GENERATED_CAMPAIGN_IMAGES[0],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(c2Ref, {
    ownerId: uid,
    title: 'Pembangunan Sumur Air Bersih Desa Sejahtera',
    category: 'Air Bersih',
    description:
      'Pengeboran sumur bor sedalam 60 meter lengkap dengan tandon filtrasi untuk 180 kepala keluarga.',
    targetAmount: 95_000_000,
    collectedAmount: 62_500_000,
    disbursedAmount: 0,
    donorCount: 1,
    status: 'aktif',
    deadline: '2026-11-30',
    imageUrl: GENERATED_CAMPAIGN_IMAGES[1],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(c3Ref, {
    ownerId: uid,
    title: 'Klinik Keliling & Pemeriksaan Lansia Gratis',
    category: 'Kesehatan',
    description:
      'Layanan pemeriksaan tekanan darah, gula darah, dan obat esensial gratis di 12 titik desa binaan.',
    targetAmount: 120_000_000,
    collectedAmount: 48_000_000,
    disbursedAmount: 0,
    donorCount: 1,
    status: 'aktif',
    deadline: '2027-02-28',
    imageUrl: GENERATED_CAMPAIGN_IMAGES[2],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 3 Donors
  batch.set(d1Ref, {
    ownerId: uid,
    name: 'PT Nusantara Energi Lestari',
    email: 'csr@nusantaraenergi.co.id',
    phone: '021-5550192',
    segment: 'Korporasi',
    address: 'Jl. Jend. Sudirman Kav. 52, Jakarta Selatan',
    totalDonated: 85_000_000,
    donationCount: 1,
    notes: 'Mitra CSR tahunan bidang pendidikan dasar.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(d2Ref, {
    ownerId: uid,
    name: 'Hendra Wijaya Kusuma',
    email: 'hendra.wk@mail.id',
    phone: '0812-8890-4412',
    segment: 'Individu',
    address: 'Jl. Dago Pakar Barat No. 18, Bandung',
    totalDonated: 62_500_000,
    donationCount: 1,
    notes: 'Donatur tetap program wakaf air bersih.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(d3Ref, {
    ownerId: uid,
    name: 'Komunitas Peduli Sesama Bogor',
    email: 'sekretariat@pedulibogor.org',
    phone: '0856-9120-3301',
    segment: 'Komunitas',
    address: 'Jl. Pajajaran No. 45, Kota Bogor',
    totalDonated: 48_000_000,
    donationCount: 1,
    notes: 'Penggalangan kolektif anggota komunitas.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 3 Donations
  batch.set(don1Ref, {
    ownerId: uid,
    receiptCode: 'DNS-2612-001A',
    campaignId: c1Ref.id,
    campaignTitle: 'Beasiswa Sekolah Dasar Pelosok Nusantara',
    donorId: d1Ref.id,
    donorName: 'PT Nusantara Energi Lestari',
    amount: 85_000_000,
    paymentMethod: 'Transfer Bank',
    donationDate: '2026-12-05',
    status: 'terverifikasi',
    notes: 'Termin pertama program beasiswa semester genap.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(don2Ref, {
    ownerId: uid,
    receiptCode: 'DNS-2612-002B',
    campaignId: c2Ref.id,
    campaignTitle: 'Pembangunan Sumur Air Bersih Desa Sejahtera',
    donorId: d2Ref.id,
    donorName: 'Hendra Wijaya Kusuma',
    amount: 62_500_000,
    paymentMethod: 'Virtual Account',
    donationDate: '2026-12-10',
    status: 'terverifikasi',
    notes: 'Donasi pembangunan sumur bor tahap 1.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(don3Ref, {
    ownerId: uid,
    receiptCode: 'DNS-2612-003C',
    campaignId: c3Ref.id,
    campaignTitle: 'Klinik Keliling & Pemeriksaan Lansia Gratis',
    donorId: d3Ref.id,
    donorName: 'Komunitas Peduli Sesama Bogor',
    amount: 48_000_000,
    paymentMethod: 'QRIS',
    donationDate: '2026-12-14',
    status: 'terverifikasi',
    notes: 'Kolektif bakti sosial Desember.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 1 Disbursement
  batch.set(disb1Ref, {
    ownerId: uid,
    referenceCode: 'PNY-2612-001A',
    campaignId: c1Ref.id,
    campaignTitle: 'Beasiswa Sekolah Dasar Pelosok Nusantara',
    recipient: 'SDN 03 Sukamaju & 4 Sekolah Mitra',
    programCategory: 'Beasiswa & Pendidikan',
    amount: 42_000_000,
    disbursedDate: '2026-12-12',
    status: 'tersalurkan',
    notes: 'Pembelian 250 paket tas, buku tulis, dan subsidi SPP.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Workspace setting sentinel
  const settingsRef = doc(db, 'workspaceSettings', uid);
  if (!existingSettings) {
    batch.set(settingsRef, {
      ownerId: uid,
      foundationName: 'Yayasan Amanah Harapan Bangsa',
      legalNumber: 'AHU-0014829.AH.01.04.Tahun 2024',
      officeAddress: 'Jl. Kemang Timur Raya No. 24, Jakarta Selatan 12730',
      bankAccount: 'Bank Syariah Indonesia · 7129048821 a.n. Yayasan Amanah Harapan Bangsa',
      sampleSeeded: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(settingsRef, {
      foundationName: existingSettings.foundationName,
      legalNumber: existingSettings.legalNumber,
      officeAddress: existingSettings.officeAddress,
      bankAccount: existingSettings.bankAccount,
      sampleSeeded: true,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'batch/seedSampleFoundationData');
  }
}

// --- Google Ad Grants Persistence ---
export async function saveSyncedAdGrantData(
  uid: string,
  payload: GoogleAdsSyncPayload,
  existingAccount: AdGrantAccount | undefined,
  existingCampaigns: AdGrantCampaign[]
): Promise<void> {
  const batch = writeBatch(db);
  const accDocId = existingAccount?.id || `${uid}_${payload.account.customerId}`;
  const accRef = doc(db, 'adGrantAccounts', accDocId);

  const accountFields = {
    customerId: payload.account.customerId,
    loginCustomerId: payload.account.loginCustomerId,
    accountName: clampString(payload.account.accountName, 140) || 'Akun Ad Grants',
    currencyCode: clampString(payload.account.currencyCode, 10) || 'USD',
    monthlyGrantCapUsd: Math.max(0, Math.min(100000, payload.account.monthlyGrantCapUsd)),
    lastSyncedAt: clampString(payload.account.lastSyncedAt, 40),
    totalImpressions: Math.max(0, payload.account.totalImpressions),
    totalClicks: Math.max(0, payload.account.totalClicks),
    averageCtr: Math.max(0, Math.min(100, payload.account.averageCtr)),
    totalSpendUsd: Math.max(0, payload.account.totalSpendUsd),
    totalConversions: Math.max(0, payload.account.totalConversions),
    lowQualityKeywords: Math.max(0, payload.account.lowQualityKeywords),
    singleWordKeywords: Math.max(0, payload.account.singleWordKeywords),
    updatedAt: serverTimestamp(),
  };

  if (existingAccount) {
    batch.update(accRef, accountFields);
  } else {
    batch.set(accRef, {
      ownerId: uid,
      ...accountFields,
      createdAt: serverTimestamp(),
    });
  }

  for (const camp of payload.campaigns.slice(0, 40)) {
    const existing = existingCampaigns.find(
      (c) =>
        c.customerId === payload.account.customerId &&
        c.googleCampaignId === camp.googleCampaignId
    );
    const campDocId =
      existing?.id || `${uid}_${payload.account.customerId}_${camp.googleCampaignId}`;
    const campRef = doc(db, 'adGrantCampaigns', campDocId);

    const campFields = {
      name: clampString(camp.name, 160) || 'Kampanye Ad Grants',
      status: camp.status,
      biddingStrategy: clampString(camp.biddingStrategy, 80) || 'MAXIMIZE_CONVERSIONS',
      dailyBudgetUsd: Math.max(0, Math.min(10000, camp.dailyBudgetUsd)),
      impressions: Math.max(0, camp.impressions),
      clicks: Math.max(0, camp.clicks),
      ctr: Math.max(0, Math.min(100, camp.ctr)),
      spendUsd: Math.max(0, camp.spendUsd),
      conversions: Math.max(0, camp.conversions),
      linkedCampaignId: existing?.linkedCampaignId || '',
      linkedCampaignTitle: existing?.linkedCampaignTitle || '',
      landingUrl: existing?.landingUrl || '',
      updatedAt: serverTimestamp(),
    };

    if (existing) {
      batch.update(campRef, campFields);
    } else {
      batch.set(campRef, {
        ownerId: uid,
        customerId: payload.account.customerId,
        googleCampaignId: camp.googleCampaignId,
        ...campFields,
        createdAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'batch/saveSyncedAdGrantData');
  }
}

export async function linkAdGrantCampaignToProgram(
  adCampaign: AdGrantCampaign,
  fundraisingCampaign: Campaign | null,
  landingUrl: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'adGrantCampaigns', adCampaign.id), {
      name: adCampaign.name,
      status: adCampaign.status,
      biddingStrategy: adCampaign.biddingStrategy,
      dailyBudgetUsd: adCampaign.dailyBudgetUsd,
      impressions: adCampaign.impressions,
      clicks: adCampaign.clicks,
      ctr: adCampaign.ctr,
      spendUsd: adCampaign.spendUsd,
      conversions: adCampaign.conversions,
      linkedCampaignId: fundraisingCampaign?.id || '',
      linkedCampaignTitle: clampString(fundraisingCampaign?.title || '', 140),
      landingUrl: clampString(landingUrl, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `adGrantCampaigns/${adCampaign.id}`
    );
  }
}

export async function updateSyncedAdCampaignStatus(
  adCampaign: AdGrantCampaign,
  status: AdGrantCampaignStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'adGrantCampaigns', adCampaign.id), {
      name: adCampaign.name,
      status,
      biddingStrategy: adCampaign.biddingStrategy,
      dailyBudgetUsd: adCampaign.dailyBudgetUsd,
      impressions: adCampaign.impressions,
      clicks: adCampaign.clicks,
      ctr: adCampaign.ctr,
      spendUsd: adCampaign.spendUsd,
      conversions: adCampaign.conversions,
      linkedCampaignId: adCampaign.linkedCampaignId,
      linkedCampaignTitle: adCampaign.linkedCampaignTitle,
      landingUrl: adCampaign.landingUrl,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `adGrantCampaigns/${adCampaign.id}`
    );
  }
}

export async function saveCreatedAdGrantCampaign(
  uid: string,
  input: {
    customerId: string;
    googleCampaignId: string;
    name: string;
    dailyBudgetUsd: number;
    linkedCampaign: Campaign | null;
    landingUrl: string;
  }
): Promise<void> {
  const docId = `${uid}_${input.customerId}_${input.googleCampaignId}`;
  try {
    await setDoc(doc(db, 'adGrantCampaigns', docId), {
      ownerId: uid,
      customerId: input.customerId,
      googleCampaignId: input.googleCampaignId,
      name: clampString(input.name, 160),
      status: 'PAUSED',
      biddingStrategy: 'MAXIMIZE_CONVERSIONS',
      dailyBudgetUsd: Math.max(1, Math.min(329, input.dailyBudgetUsd)),
      impressions: 0,
      clicks: 0,
      ctr: 0,
      spendUsd: 0,
      conversions: 0,
      linkedCampaignId: input.linkedCampaign?.id || '',
      linkedCampaignTitle: clampString(input.linkedCampaign?.title || '', 140),
      landingUrl: clampString(input.landingUrl, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `adGrantCampaigns/${docId}`);
  }
}

export async function deleteAdGrantCampaign(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'adGrantCampaigns', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `adGrantCampaigns/${id}`);
  }
}

