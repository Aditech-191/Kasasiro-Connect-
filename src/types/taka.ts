import type { KampalaArea, RequestStatus, UserRole, WasteType } from '../lib/takaRules';

export interface Profile {
  id: number;
  uid: string;
  demoKey: string | null;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  area: KampalaArea | string;
  language: 'en' | 'lg';
  points: number;
}

export interface PickupRequestItem {
  id: number;
  householdId: number;
  householdName: string;
  wasteType: WasteType | string;
  estimatedKg: number;
  photoUrl: string;
  area: KampalaArea | string;
  parishNote: string;
  lat: number;
  lng: number;
  preferredTime: string;
  isSorted: boolean;
  status: RequestStatus | string;
  createdAt: string;
  pickupId: number | null;
  collectorId: number | null;
  recyclerId: number | null;
  actualKg: number | null;
  sortedVerified: boolean | null;
  pointsAwarded: number | null;
  collectorNotes: string | null;
  acceptedAt: string | null;
  collectedAt: string | null;
}

export interface MaterialListing {
  id: number;
  recyclerId: number;
  wasteType: WasteType | string;
  pricePerKgUgx: number;
  minKg: number;
  notes: string;
  updatedAt: string;
}

export interface RecyclerHub {
  id: number;
  ownerProfileId: number | null;
  name: string;
  area: string;
  address: string;
  phoneWhatsapp: string;
  lat: number;
  lng: number;
  hours: string;
  description: string;
  verified: boolean;
  materials: MaterialListing[];
}

export interface QuizQuestionItem {
  id: number;
  question: string;
  options: string[];
  pointsReward: number;
}

export interface LessonItem {
  id: number;
  slug: string;
  wasteType: string;
  title: string;
  titleLg: string;
  summary: string;
  dos: string[];
  donts: string[];
  whereItGoes: string;
  pointsReward: number;
  questions: QuizQuestionItem[];
  completion: {
    score: number;
    totalQuestions: number;
    passed: boolean;
  } | null;
}

export interface BadgeItem {
  id: number;
  code: string;
  name: string;
  description: string;
  minPoints: number;
  iconName: string;
  earned: boolean;
}

export interface PointsLedgerItem {
  id: number;
  delta: number;
  reason: string;
  category: string;
  referenceId: string;
  createdAt: string;
}

export interface RedemptionItem {
  id: number;
  perkId: string;
  perkTitle: string;
  pointsSpent: number;
  voucherCode: string;
  recipientNote: string;
  status: string;
  createdAt: string;
}

export interface RewardsPayload {
  pointsBalance: number;
  badges: BadgeItem[];
  perks: Array<{
    id: string;
    title: string;
    provider: string;
    pointsCost: number;
    valueUgx: number;
    description: string;
  }>;
  ledger: PointsLedgerItem[];
  redemptions: RedemptionItem[];
  topMembers: Array<{
    id: number;
    fullName: string;
    area: string;
    role: string;
    points: number;
  }>;
  areaLeaderboard: Array<{
    area: string;
    totalPoints: number;
    members: number;
  }>;
}

export interface ImpactPayload {
  totalKgCollected: number;
  pickupsCompleted: number;
  openRequestsCount: number;
  activeRecyclersCount: number;
  recyclingRate: number;
  topAreas: Array<{
    area: string;
    collectedKg: number;
    pickupsCompleted: number;
    openRequests: number;
  }>;
  byWasteType: Array<{
    wasteType: string;
    kg: number;
  }>;
  kasaAnalytics?: {
    totalQuestions: number;
    unansweredCount: number;
    topQuestions: Array<{
      question: string;
      count: number;
      topic: string;
    }>;
    unansweredQuestions: Array<{
      question: string;
      count: number;
      language: string;
    }>;
  };
}

export type KasaScreenRoute =
  | 'pickups'
  | 'pickup_wizard'
  | 'recyclers'
  | 'learn'
  | 'rewards'
  | 'impact'
  | 'auth';

export interface KasaAction {
  screen: KasaScreenRoute;
  label: string;
}

export interface KasaChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  content: string;
  language: 'en' | 'lg';
  action?: KasaAction | null;
  fallbackWhatsappUrl?: string | null;
  createdAt: string;
}
