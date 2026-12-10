export type UserRole = 'household' | 'collector' | 'recycler' | 'admin';

export type KampalaArea =
  | 'Wandegeya'
  | 'Kikoni'
  | 'Ntinda'
  | 'Makindye'
  | 'Nakawa';

export type WasteType =
  | 'plastic'
  | 'paper'
  | 'glass'
  | 'metal'
  | 'organic'
  | 'ewaste'
  | 'hazardous'
  | 'mixed';

export type RequestStatus = 'open' | 'accepted' | 'collected' | 'cancelled';

export interface AreaCoord {
  name: KampalaArea;
  lat: number;
  lng: number;
  division: string;
}

export const KAMPALA_AREAS: readonly AreaCoord[] = [
  { name: 'Wandegeya', lat: 0.3316, lng: 32.5706, division: 'Kawempe / Central' },
  { name: 'Kikoni', lat: 0.3358, lng: 32.5594, division: 'Kawempe South' },
  { name: 'Ntinda', lat: 0.3547, lng: 32.6126, division: 'Nakawa Division' },
  { name: 'Makindye', lat: 0.2812, lng: 32.5875, division: 'Makindye Division' },
  { name: 'Nakawa', lat: 0.3292, lng: 32.6139, division: 'Nakawa Industrial' },
] as const;

export const WASTE_CATEGORIES: readonly {
  id: WasteType;
  label: string;
  labelLg: string;
  recyclable: boolean;
  pointsPerKg: number;
}[] = [
  { id: 'plastic', label: 'Plastic (PET / HDPE)', labelLg: 'Obucupa', recyclable: true, pointsPerKg: 12 },
  { id: 'paper', label: 'Paper & Cardboard', labelLg: 'Empapula', recyclable: true, pointsPerKg: 10 },
  { id: 'glass', label: 'Glass Bottles & Jars', labelLg: 'Endabirwamu', recyclable: true, pointsPerKg: 8 },
  { id: 'metal', label: 'Metal & Cans', labelLg: 'Ekyuma', recyclable: true, pointsPerKg: 15 },
  { id: 'organic', label: 'Organic & Food Scraps', labelLg: 'Ebisasiro by’emmere', recyclable: true, pointsPerKg: 6 },
  { id: 'ewaste', label: 'Electronics (E-Waste)', labelLg: 'Ebyuma by’amasannyalaze', recyclable: true, pointsPerKg: 20 },
  { id: 'hazardous', label: 'Hazardous / Medical', labelLg: 'Ebintu eby’obulabe', recyclable: false, pointsPerKg: 5 },
  { id: 'mixed', label: 'Mixed General Waste', labelLg: 'Ebisasiro ebitabuddwa', recyclable: false, pointsPerKg: 3 },
] as const;

export const PREFERRED_TIMES: readonly string[] = [
  'Morning (8:00 AM – 11:00 AM)',
  'Midday (11:00 AM – 2:00 PM)',
  'Afternoon (2:00 PM – 5:00 PM)',
  'Evening (5:00 PM – 7:00 PM)',
];

export interface PerkItem {
  id: string;
  title: string;
  provider: string;
  pointsCost: number;
  valueUgx: number;
  description: string;
}

export const REWARD_PERKS: readonly PerkItem[] = [
  {
    id: 'mtn-airtime-2k',
    title: '2,000 UGX Mobile Airtime',
    provider: 'MTN / Airtel Uganda',
    pointsCost: 80,
    valueUgx: 2000,
    description: 'Instant top-up voucher for any Ugandan mobile number.',
  },
  {
    id: 'airtime-5k',
    title: '5,000 UGX Mobile Data Bundle',
    provider: 'MTN / Airtel Uganda',
    pointsCost: 180,
    valueUgx: 5000,
    description: '1.5 GB weekly data bundle voucher code.',
  },
  {
    id: 'compost-bag-10kg',
    title: '10 kg Organic Compost Bag',
    provider: 'Ntinda Urban Farms',
    pointsCost: 220,
    valueUgx: 12000,
    description: 'Nutrient-rich compost soil for home gardens and sacks.',
  },
  {
    id: 'market-discount-10k',
    title: '10,000 UGX Fresh Produce Credit',
    provider: 'Wandegeya Eco Vendors',
    pointsCost: 340,
    valueUgx: 10000,
    description: 'Redeemable discount code at participating stalls.',
  },
];

export function getAreaCoords(area: string): AreaCoord {
  return KAMPALA_AREAS.find((a) => a.name.toLowerCase() === area.toLowerCase()) ?? KAMPALA_AREAS[0];
}

export function getWasteMeta(wasteType: string) {
  return (
    WASTE_CATEGORIES.find((w) => w.id === wasteType) ?? {
      id: 'mixed' as WasteType,
      label: 'Mixed General Waste',
      labelLg: 'Ebisasiro',
      recyclable: false,
      pointsPerKg: 3,
    }
  );
}

export function calculatePickupPoints(
  actualKg: number,
  wasteType: string,
  sortedVerified: boolean,
): { basePoints: number; sortedBonus: number; totalPoints: number } {
  const safeKg = Math.max(0.5, Math.min(500, Number.isFinite(actualKg) ? actualKg : 0));
  const meta = getWasteMeta(wasteType);
  const basePoints = Math.round(safeKg * meta.pointsPerKg);
  const sortedBonus = sortedVerified && meta.recyclable ? Math.max(10, Math.round(safeKg * 4)) : 0;
  return {
    basePoints,
    sortedBonus,
    totalPoints: basePoints + sortedBonus,
  };
}

export function computeRecyclingRate(
  completedPickups: ReadonlyArray<{ actualKg: number; wasteType: string; sortedVerified: boolean }>,
): number {
  if (completedPickups.length === 0) return 0;
  let totalKg = 0;
  let recycledKg = 0;
  for (const item of completedPickups) {
    const kg = Math.max(0, Number(item.actualKg) || 0);
    totalKg += kg;
    const meta = getWasteMeta(item.wasteType);
    if (meta.recyclable && item.sortedVerified) {
      recycledKg += kg;
    }
  }
  if (totalKg <= 0) return 0;
  return Math.round((recycledKg / totalKg) * 100);
}

export interface QuizGradeInput {
  id: number;
  correctIndex: number;
  pointsReward: number;
}

export function evaluateQuizAnswers(
  questions: ReadonlyArray<QuizGradeInput>,
  selectedIndices: ReadonlyArray<number>,
): { score: number; total: number; passed: boolean; pointsEarned: number } {
  const total = questions.length;
  if (total === 0) {
    return { score: 0, total: 0, passed: false, pointsEarned: 0 };
  }
  let score = 0;
  let pointsEarned = 0;
  questions.forEach((q, idx) => {
    if (selectedIndices[idx] === q.correctIndex) {
      score += 1;
      pointsEarned += q.pointsReward;
    }
  });
  const passThreshold = Math.ceil(total * 0.5);
  const passed = score >= passThreshold;
  return {
    score,
    total,
    passed,
    pointsEarned: passed ? pointsEarned : 0,
  };
}

export function canRedeemPerk(currentPoints: number, perkCost: number): boolean {
  return Number.isFinite(currentPoints) && currentPoints >= perkCost && perkCost > 0;
}

export function formatUgx(amount: number): string {
  const safe = Math.round(Number.isFinite(amount) ? amount : 0);
  return `UGX ${safe.toLocaleString('en-US')}`;
}

export function normalizeUgandaPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.startsWith('256') && digits.length >= 12) {
    return digits.slice(0, 12);
  }
  if (digits.startsWith('0') && digits.length === 10) {
    return `256${digits.slice(1)}`;
  }
  if (digits.length === 9 && digits.startsWith('7')) {
    return `256${digits}`;
  }
  return digits;
}

export function buildWhatsappLink(rawPhone: string, message: string): string {
  const normalized = normalizeUgandaPhone(rawPhone);
  const safePhone = normalized || '256700000000';
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${safePhone}?text=${encoded}`;
}

export function generateVoucherCode(perkId: string, redemptionId: number): string {
  const prefix = perkId.slice(0, 3).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
  const padded = String(redemptionId).padStart(4, '0');
  return `TAKA-${prefix}-${padded}`;
}

export interface UserLevelInfo {
  level: 'Seedling' | 'Sorter' | 'Eco Champion';
  nextLevel: string | null;
  progressPercent: number;
  pointsToNext: number;
}

export function getUserLevel(points: number): UserLevelInfo {
  const safe = Math.max(0, Math.round(Number.isFinite(points) ? points : 0));
  if (safe < 150) {
    return {
      level: 'Seedling',
      nextLevel: 'Sorter',
      progressPercent: Math.min(100, Math.round((safe / 150) * 100)),
      pointsToNext: 150 - safe,
    };
  }
  if (safe < 300) {
    return {
      level: 'Sorter',
      nextLevel: 'Eco Champion',
      progressPercent: Math.min(100, Math.round(((safe - 150) / 150) * 100)),
      pointsToNext: 300 - safe,
    };
  }
  return {
    level: 'Eco Champion',
    nextLevel: null,
    progressPercent: 100,
    pointsToNext: 0,
  };
}

export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

