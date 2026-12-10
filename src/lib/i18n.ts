export type LanguageCode = 'en' | 'lg';

interface CopyBundle {
  brandName: string;
  tagline: string;
  navPickups: string;
  navRecyclers: string;
  navLearn: string;
  navImpact: string;
  requestPickupCta: string;
  requestPickupLugandaHint: string;
  collectorQueueTitle: string;
  sortingGuideTitle: string;
  rewardsTitle: string;
  impactTitle: string;
  openStatus: string;
  acceptedStatus: string;
  onTheWayStatus: string;
  collectedStatus: string;
  cancelledStatus: string;
  sortedLabel: string;
  unsortedLabel: string;
}

export const COPY: Record<LanguageCode, CopyBundle> = {
  en: {
    brandName: 'Kasasiro Connect',
    tagline: 'Sort it. Send it. Earn from it.',
    navPickups: 'Pickups',
    navRecyclers: 'Recyclers',
    navLearn: 'Learn & Rewards',
    navImpact: 'Impact',
    requestPickupCta: 'Request Pickup',
    // Marked for native Luganda speaker review
    requestPickupLugandaHint: 'Saba okuggyibwako kasasiro [Luganda review]',
    collectorQueueTitle: 'Nearby Pickup Jobs',
    sortingGuideTitle: 'How to Sort Waste',
    rewardsTitle: 'Points & Perks',
    impactTitle: 'Kampala Impact',
    openStatus: 'Requested',
    acceptedStatus: 'Accepted',
    onTheWayStatus: 'On the way',
    collectedStatus: 'Collected',
    cancelledStatus: 'Cancelled',
    sortedLabel: 'Sorted',
    unsortedLabel: 'Mixed',
  },
  // Starter Luganda translation dictionary — marked for native-speaker review before production rollout
  lg: {
    brandName: 'Kasasiro Connect',
    tagline: 'Yawula. Wereza. Funa empeera. [Luganda review]',
    navPickups: 'Okuggyibwako [Luganda review]',
    navRecyclers: 'Abagula [Luganda review]',
    navLearn: 'Yiga & Empeera [Luganda review]',
    navImpact: 'Enkola [Luganda review]',
    requestPickupCta: 'Saba okuggyibwako kasasiro [Luganda review]',
    requestPickupLugandaHint: 'Yawula kasasiro ofune obubonero [Luganda review]',
    collectorQueueTitle: 'Emirimu gy’Okuggyako Kasasiro [Luganda review]',
    sortingGuideTitle: 'Engeri y’Okwawula Kasasiro [Luganda review]',
    rewardsTitle: 'Obubonero & Empeera [Luganda review]',
    impactTitle: 'Omulimu mu Kampala [Luganda review]',
    openStatus: 'Kisabiddwa',
    acceptedStatus: 'Kikkiriziddwa',
    onTheWayStatus: 'Ari mu kkubo',
    collectedStatus: 'Kikuŋŋaanyiziddwa',
    cancelledStatus: 'Kisaziddwamu',
    sortedLabel: 'Byawuddwa',
    unsortedLabel: 'Bitabuddwa',
  },
};

export function t(lang: LanguageCode, key: keyof CopyBundle): string {
  return COPY[lang]?.[key] ?? COPY.en[key];
}
