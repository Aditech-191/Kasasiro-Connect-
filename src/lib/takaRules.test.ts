import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsappLink,
  calculateDistanceKm,
  calculatePickupPoints,
  canRedeemPerk,
  computeRecyclingRate,
  evaluateQuizAnswers,
  formatUgx,
  generateVoucherCode,
  getAreaCoords,
  getUserLevel,
  normalizeUgandaPhone,
} from './takaRules';

test('calculatePickupPoints awards base + sorted bonus for recyclable materials', () => {
  const sortedPlastic = calculatePickupPoints(10, 'plastic', true);
  assert.equal(sortedPlastic.basePoints, 120);
  assert.equal(sortedPlastic.sortedBonus, 40);
  assert.equal(sortedPlastic.totalPoints, 160);

  const unsortedPlastic = calculatePickupPoints(10, 'plastic', false);
  assert.equal(unsortedPlastic.basePoints, 120);
  assert.equal(unsortedPlastic.sortedBonus, 0);
  assert.equal(unsortedPlastic.totalPoints, 120);

  const mixedWaste = calculatePickupPoints(10, 'mixed', true);
  assert.equal(mixedWaste.sortedBonus, 0);
  assert.equal(mixedWaste.totalPoints, 30);
});

test('computeRecyclingRate computes rounded kg percentage accurately', () => {
  const rate = computeRecyclingRate([
    { actualKg: 15, wasteType: 'plastic', sortedVerified: true },
    { actualKg: 5, wasteType: 'mixed', sortedVerified: false },
  ]);
  assert.equal(rate, 75);
  assert.equal(computeRecyclingRate([]), 0);
});

test('evaluateQuizAnswers checks passing threshold and calculates points', () => {
  const questions = [
    { id: 1, correctIndex: 1, pointsReward: 25 },
    { id: 2, correctIndex: 0, pointsReward: 25 },
  ];
  const passAll = evaluateQuizAnswers(questions, [1, 0]);
  assert.equal(passAll.score, 2);
  assert.equal(passAll.passed, true);
  assert.equal(passAll.pointsEarned, 50);

  const failAll = evaluateQuizAnswers(questions, [0, 2]);
  assert.equal(failAll.score, 0);
  assert.equal(failAll.passed, false);
  assert.equal(failAll.pointsEarned, 0);
});

test('canRedeemPerk enforces sufficient balance', () => {
  assert.equal(canRedeemPerk(180, 180), true);
  assert.equal(canRedeemPerk(79, 80), false);
});

test('Uganda phone normalization and WhatsApp URL builder', () => {
  assert.equal(normalizeUgandaPhone('0772 123 456'), '256772123456');
  assert.equal(normalizeUgandaPhone('+256 701 987 654'), '256701987654');
  const url = buildWhatsappLink('0772123456', 'Hello from Kasasiro Connect');
  assert.ok(url.startsWith('https://wa.me/256772123456?text='));
});

test('Kampala area lookup and formatting helpers', () => {
  const ntinda = getAreaCoords('Ntinda');
  assert.equal(ntinda.name, 'Ntinda');
  assert.ok(ntinda.lat > 0.3 && ntinda.lng > 32.5);
  assert.equal(formatUgx(1250), 'UGX 1,250');
  assert.equal(generateVoucherCode('mtn-airtime', 7), 'TAKA-MTN-0007');
});

test('getUserLevel progresses Seedling -> Sorter -> Eco Champion', () => {
  assert.equal(getUserLevel(45).level, 'Seedling');
  assert.equal(getUserLevel(45).nextLevel, 'Sorter');
  assert.equal(getUserLevel(180).level, 'Sorter');
  assert.equal(getUserLevel(180).nextLevel, 'Eco Champion');
  assert.equal(getUserLevel(350).level, 'Eco Champion');
  assert.equal(getUserLevel(350).progressPercent, 100);
});

test('calculateDistanceKm returns realistic Kampala neighborhood distance', () => {
  const wandegeya = getAreaCoords('Wandegeya');
  const ntinda = getAreaCoords('Ntinda');
  const km = calculateDistanceKm(wandegeya.lat, wandegeya.lng, ntinda.lat, ntinda.lng);
  assert.ok(km > 3 && km < 8);
});
