import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import { ensureSeeded } from './src/db/seed.ts';
import {
  badges,
  chatAnalytics,
  chatMessages,
  chatSessions,
  lessons,
  materials,
  pickupRequests,
  pickups,
  pointsLedger,
  profiles,
  quizCompletions,
  quizQuestions,
  recyclers,
  rewardRedemptions,
} from './src/db/schema.ts';
import {
  optionalAuth,
  requireAuth,
  signDemoToken,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  KAMPALA_AREAS,
  REWARD_PERKS,
  WASTE_CATEGORIES,
  calculatePickupPoints,
  computeRecyclingRate,
  evaluateQuizAnswers,
  generateVoucherCode,
  getAreaCoords,
} from './src/lib/takaRules.ts';
import {
  KasaSlidingRateLimiter,
  anonymizeQuestionForAnalytics,
  buildKasaSupportWhatsappUrl,
  detectOffTopicRequest,
  detectPromptInjection,
  sanitizeChatInput,
} from './src/lib/kasaRules.ts';
import { formatFriendlyKasaError, runKasaAssistant } from './src/server/kasaLlm.ts';

const PORT = 3000;

const VALID_AREAS = new Set<string>(KAMPALA_AREAS.map((a) => a.name));
const VALID_WASTE_TYPES = new Set<string>(WASTE_CATEGORIES.map((w) => w.id));
const VALID_ROLES = new Set(['household', 'collector', 'recycler']);
const kasaRateLimiter = new KasaSlidingRateLimiter();

function sanitizePhotoUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed) &&
    trimmed.length <= 1_400_000
  ) {
    return trimmed;
  }
  return '';
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'takaconnect' });
  });

  // Lazy seed middleware for API routes
  app.use('/api', async (req, res, next) => {
    if (req.path === '/health') {
      next();
      return;
    }
    try {
      await ensureSeeded();
      next();
    } catch (err) {
      console.error('Database initialization error:', err);
      res.status(503).json({ error: 'Database is initializing. Please retry shortly.' });
    }
  });

  // Demo login for the 3 seeded role accounts
  app.post('/api/auth/demo', async (req, res) => {
    try {
      const demoKey = String(req.body?.demoKey ?? '').trim();
      if (!VALID_ROLES.has(demoKey)) {
        res.status(400).json({ error: 'Select household, collector, or recycler demo role.' });
        return;
      }

      const found = await db
        .select()
        .from(profiles)
        .where(eq(profiles.demoKey, demoKey))
        .limit(1);

      const profile = found[0];
      if (!profile) {
        res.status(404).json({ error: 'Demo account not found.' });
        return;
      }

      const token = signDemoToken({
        uid: profile.uid,
        demoKey: profile.demoKey ?? demoKey,
        email: profile.email,
        name: profile.fullName,
      });

      res.json({ token, profile });
    } catch (err) {
      console.error('Demo auth failed:', err);
      res.status(500).json({ error: 'Failed to start demo session.' });
    }
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
    res.json({ profile: req.profile, isDemo: Boolean(req.auth?.isDemo) });
  });

  app.put('/api/auth/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const profileId = req.profile!.id;
      const fullName =
        typeof req.body?.fullName === 'string' && req.body.fullName.trim().length >= 2
          ? req.body.fullName.trim().slice(0, 80)
          : req.profile!.fullName;
      const phone =
        typeof req.body?.phone === 'string'
          ? req.body.phone.trim().slice(0, 20)
          : req.profile!.phone;
      const role =
        typeof req.body?.role === 'string' && VALID_ROLES.has(req.body.role)
          ? req.body.role
          : req.profile!.role;
      const area =
        typeof req.body?.area === 'string' && VALID_AREAS.has(req.body.area)
          ? req.body.area
          : req.profile!.area;
      const language =
        req.body?.language === 'lg' || req.body?.language === 'en'
          ? req.body.language
          : req.profile!.language;

      const updated = await db
        .update(profiles)
        .set({ fullName, phone, role, area, language })
        .where(eq(profiles.id, profileId))
        .returning();

      res.json({ profile: updated[0] });
    } catch (err) {
      console.error('Update profile failed:', err);
      res.status(500).json({ error: 'Could not update profile.' });
    }
  });

  // Pickup requests feed
  app.get('/api/pickups', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const areaFilter = typeof req.query['area'] === 'string' ? req.query['area'] : '';
      const statusFilter = typeof req.query['status'] === 'string' ? req.query['status'] : '';
      const wasteFilter = typeof req.query['wasteType'] === 'string' ? req.query['wasteType'] : '';
      const mineOnly = req.query['mine'] === '1';

      const rows = await db
        .select({
          id: pickupRequests.id,
          householdId: pickupRequests.householdId,
          householdName: profiles.fullName,
          wasteType: pickupRequests.wasteType,
          estimatedKg: pickupRequests.estimatedKg,
          photoUrl: pickupRequests.photoUrl,
          area: pickupRequests.area,
          parishNote: pickupRequests.parishNote,
          lat: pickupRequests.lat,
          lng: pickupRequests.lng,
          preferredTime: pickupRequests.preferredTime,
          isSorted: pickupRequests.isSorted,
          status: pickupRequests.status,
          createdAt: pickupRequests.createdAt,
          pickupId: pickups.id,
          collectorId: pickups.collectorId,
          recyclerId: pickups.recyclerId,
          actualKg: pickups.actualKg,
          sortedVerified: pickups.sortedVerified,
          pointsAwarded: pickups.pointsAwarded,
          collectorNotes: pickups.collectorNotes,
          acceptedAt: pickups.acceptedAt,
          collectedAt: pickups.collectedAt,
        })
        .from(pickupRequests)
        .innerJoin(profiles, eq(pickupRequests.householdId, profiles.id))
        .leftJoin(pickups, eq(pickups.requestId, pickupRequests.id))
        .orderBy(desc(pickupRequests.createdAt));

      const filtered = rows.filter((row) => {
        if (areaFilter && areaFilter !== 'all' && row.area !== areaFilter) return false;
        if (statusFilter && statusFilter !== 'all' && row.status !== statusFilter) return false;
        if (wasteFilter && wasteFilter !== 'all' && row.wasteType !== wasteFilter) return false;
        if (mineOnly && req.profile) {
          if (req.profile.role === 'household' && row.householdId !== req.profile.id) return false;
          if (
            req.profile.role === 'collector' &&
            row.status !== 'open' &&
            row.collectorId !== req.profile.id
          ) {
            return false;
          }
        }
        return true;
      });

      res.json({ requests: filtered });
    } catch (err) {
      console.error('Fetch pickups failed:', err);
      res.status(500).json({ error: 'Unable to load pickup requests.' });
    }
  });

  app.post('/api/pickups', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.profile!;
      if (user.role !== 'household' && user.role !== 'admin') {
        res.status(403).json({ error: 'Switch to a Household account to request a pickup.' });
        return;
      }

      const wasteType = String(req.body?.wasteType ?? '').trim();
      const area = String(req.body?.area ?? '').trim();
      const parishNote = String(req.body?.parishNote ?? '').trim().slice(0, 180);
      const preferredTime = String(req.body?.preferredTime ?? '').trim().slice(0, 60);
      const estimatedKg = Number(req.body?.estimatedKg);
      const isSorted = Boolean(req.body?.isSorted ?? true);
      const photoUrl = sanitizePhotoUrl(req.body?.photoUrl);

      if (!VALID_WASTE_TYPES.has(wasteType)) {
        res.status(400).json({ error: 'Please select a valid waste category.' });
        return;
      }
      if (!VALID_AREAS.has(area)) {
        res.status(400).json({ error: 'Please select a Kampala area.' });
        return;
      }
      if (!Number.isFinite(estimatedKg) || estimatedKg < 0.5 || estimatedKg > 500) {
        res.status(400).json({ error: 'Estimated weight must be between 0.5 kg and 500 kg.' });
        return;
      }
      if (!preferredTime) {
        res.status(400).json({ error: 'Please choose a preferred pickup time window.' });
        return;
      }

      const areaDefault = getAreaCoords(area);
      const rawLat = Number(req.body?.lat);
      const rawLng = Number(req.body?.lng);
      const lat =
        Number.isFinite(rawLat) && rawLat > 0.1 && rawLat < 0.6 ? rawLat : areaDefault.lat;
      const lng =
        Number.isFinite(rawLng) && rawLng > 32.3 && rawLng < 32.9 ? rawLng : areaDefault.lng;

      const created = await db
        .insert(pickupRequests)
        .values({
          householdId: user.id,
          wasteType,
          estimatedKg: Math.round(estimatedKg * 10) / 10,
          photoUrl,
          area,
          parishNote,
          lat,
          lng,
          preferredTime,
          isSorted,
          status: 'open',
        })
        .returning();

      res.status(201).json({ request: created[0] });
    } catch (err) {
      console.error('Create pickup request failed:', err);
      res.status(500).json({ error: 'Unable to create pickup request.' });
    }
  });

  app.patch('/api/pickups/:id/cancel', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params['id']);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid pickup request ID.' });
        return;
      }

      const existing = await db
        .select()
        .from(pickupRequests)
        .where(eq(pickupRequests.id, id))
        .limit(1);

      const item = existing[0];
      if (!item) {
        res.status(404).json({ error: 'Pickup request not found.' });
        return;
      }
      if (item.householdId !== req.profile!.id && req.profile!.role !== 'admin') {
        res.status(403).json({ error: 'You can only cancel your own pickup request.' });
        return;
      }
      if (item.status !== 'open') {
        res.status(409).json({ error: 'Only open requests can be cancelled.' });
        return;
      }

      const updated = await db
        .update(pickupRequests)
        .set({ status: 'cancelled' })
        .where(eq(pickupRequests.id, id))
        .returning();

      res.json({ request: updated[0] });
    } catch (err) {
      console.error('Cancel pickup failed:', err);
      res.status(500).json({ error: 'Unable to cancel pickup request.' });
    }
  });

  app.patch('/api/pickups/:id/accept', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.profile!;
      if (user.role !== 'collector' && user.role !== 'admin') {
        res.status(403).json({ error: 'Only collector accounts can accept pickup requests.' });
        return;
      }
      const id = Number(req.params['id']);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid pickup ID.' });
        return;
      }

      const result = await db.transaction(async (tx) => {
        const updatedReq = await tx
          .update(pickupRequests)
          .set({ status: 'accepted' })
          .where(and(eq(pickupRequests.id, id), eq(pickupRequests.status, 'open')))
          .returning();

        if (updatedReq.length === 0) {
          return null;
        }

        const insertedPickup = await tx
          .insert(pickups)
          .values({
            requestId: id,
            collectorId: user.id,
            sortedVerified: updatedReq[0].isSorted,
            collectorNotes:
              typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 180) : '',
          })
          .returning();

        return { request: updatedReq[0], pickup: insertedPickup[0] };
      });

      if (!result) {
        res.status(409).json({ error: 'This pickup request is no longer open.' });
        return;
      }

      res.json(result);
    } catch (err) {
      console.error('Accept pickup failed:', err);
      res.status(500).json({ error: 'Unable to accept pickup request.' });
    }
  });

  app.patch('/api/pickups/:id/collect', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.profile!;
      if (user.role !== 'collector' && user.role !== 'admin') {
        res.status(403).json({ error: 'Only collector accounts can complete pickups.' });
        return;
      }

      const id = Number(req.params['id']);
      const actualKg = Number(req.body?.actualKg);
      const sortedVerified = Boolean(req.body?.sortedVerified ?? true);
      const recyclerIdRaw = req.body?.recyclerId ? Number(req.body.recyclerId) : null;
      const collectorNotes =
        typeof req.body?.collectorNotes === 'string'
          ? req.body.collectorNotes.trim().slice(0, 200)
          : '';

      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid pickup ID.' });
        return;
      }
      if (!Number.isFinite(actualKg) || actualKg < 0.5 || actualKg > 500) {
        res.status(400).json({ error: 'Actual weight must be between 0.5 kg and 500 kg.' });
        return;
      }

      const result = await db.transaction(async (tx) => {
        const reqRows = await tx
          .select()
          .from(pickupRequests)
          .where(eq(pickupRequests.id, id))
          .limit(1);

        const reqItem = reqRows[0];
        if (!reqItem || reqItem.status !== 'accepted') {
          return { error: 'Pickup must be accepted before marking collected.', status: 409 as const };
        }

        const pickupRows = await tx
          .select()
          .from(pickups)
          .where(eq(pickups.requestId, id))
          .limit(1);

        const pickupRow = pickupRows[0];
        if (!pickupRow) {
          return { error: 'Pickup assignment not found.', status: 404 as const };
        }
        if (pickupRow.collectorId !== user.id && user.role !== 'admin') {
          return { error: 'Only the assigned collector can complete this pickup.', status: 403 as const };
        }

        const roundedKg = Math.round(actualKg * 10) / 10;
        const pointsCalc = calculatePickupPoints(roundedKg, reqItem.wasteType, sortedVerified);
        const collectorBonus = sortedVerified ? 25 : 15;

        await tx
          .update(pickupRequests)
          .set({ status: 'collected', isSorted: sortedVerified })
          .where(eq(pickupRequests.id, id));

        const updatedPickup = await tx
          .update(pickups)
          .set({
            actualKg: roundedKg,
            sortedVerified,
            recyclerId: recyclerIdRaw && Number.isInteger(recyclerIdRaw) ? recyclerIdRaw : null,
            pointsAwarded: pointsCalc.totalPoints,
            collectorNotes,
            collectedAt: new Date(),
          })
          .where(eq(pickups.id, pickupRow.id))
          .returning();

        // Award household points
        await tx
          .update(profiles)
          .set({ points: sql`${profiles.points} + ${pointsCalc.totalPoints}` })
          .where(eq(profiles.id, reqItem.householdId));

        await tx.insert(pointsLedger).values({
          profileId: reqItem.householdId,
          delta: pointsCalc.totalPoints,
          reason: `Collected ${roundedKg} kg ${reqItem.wasteType} in ${reqItem.area}${sortedVerified ? ' (Sorted bonus)' : ''}`,
          category: sortedVerified ? 'sorted_bonus' : 'pickup',
          referenceId: String(id),
        });

        // Award collector verification bonus
        await tx
          .update(profiles)
          .set({ points: sql`${profiles.points} + ${collectorBonus}` })
          .where(eq(profiles.id, user.id));

        await tx.insert(pointsLedger).values({
          profileId: user.id,
          delta: collectorBonus,
          reason: `Completed pickup #${id} (${roundedKg} kg in ${reqItem.area})`,
          category: 'pickup',
          referenceId: String(id),
        });

        return {
          pickup: updatedPickup[0],
          pointsAwarded: pointsCalc.totalPoints,
          collectorBonus,
        };
      });

      if ('error' in result && result.error) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      res.json(result);
    } catch (err) {
      console.error('Complete pickup failed:', err);
      res.status(500).json({ error: 'Unable to complete pickup.' });
    }
  });

  // Recyclers directory & material pricing
  app.get('/api/recyclers', async (req, res) => {
    try {
      const materialFilter =
        typeof req.query['material'] === 'string' ? req.query['material'] : '';
      const areaFilter = typeof req.query['area'] === 'string' ? req.query['area'] : '';

      const allRecyclers = await db.select().from(recyclers).orderBy(recyclers.id);
      const allMaterials = await db.select().from(materials).orderBy(desc(materials.pricePerKgUgx));

      const enriched = allRecyclers
        .map((r) => ({
          ...r,
          materials: allMaterials.filter((m) => m.recyclerId === r.id),
        }))
        .filter((r) => {
          if (areaFilter && areaFilter !== 'all' && r.area !== areaFilter) return false;
          if (
            materialFilter &&
            materialFilter !== 'all' &&
            !r.materials.some((m) => m.wasteType === materialFilter)
          ) {
            return false;
          }
          return true;
        });

      res.json({ recyclers: enriched });
    } catch (err) {
      console.error('Fetch recyclers failed:', err);
      res.status(500).json({ error: 'Unable to load recyclers directory.' });
    }
  });

  app.post('/api/recyclers/materials', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.profile!;
      if (user.role !== 'recycler' && user.role !== 'admin') {
        res.status(403).json({ error: 'Only recycler accounts can update material buy prices.' });
        return;
      }

      const wasteType = String(req.body?.wasteType ?? '').trim();
      const pricePerKgUgx = Number(req.body?.pricePerKgUgx);
      const minKg = Number(req.body?.minKg ?? 2);
      const notes = String(req.body?.notes ?? '').trim().slice(0, 140);

      if (!VALID_WASTE_TYPES.has(wasteType) || wasteType === 'mixed' || wasteType === 'hazardous') {
        res.status(400).json({ error: 'Select a recyclable material category.' });
        return;
      }
      if (!Number.isFinite(pricePerKgUgx) || pricePerKgUgx < 50 || pricePerKgUgx > 50000) {
        res.status(400).json({ error: 'Price per kg must be between 50 and 50,000 UGX.' });
        return;
      }

      let ownedRecyclers = await db
        .select()
        .from(recyclers)
        .where(eq(recyclers.ownerProfileId, user.id))
        .limit(1);

      let recyclerRow = ownedRecyclers[0];
      if (!recyclerRow) {
        const coords = getAreaCoords(user.area);
        const inserted = await db
          .insert(recyclers)
          .values({
            ownerProfileId: user.id,
            name: `${user.fullName} Recovery Hub`,
            area: user.area,
            address: `${user.area}, Kampala`,
            phoneWhatsapp: user.phone || '256754991204',
            lat: coords.lat,
            lng: coords.lng,
            description: 'Registered Kasasiro Connect material buyer.',
            verified: true,
          })
          .returning();
        recyclerRow = inserted[0];
      }

      const existingMaterial = await db
        .select()
        .from(materials)
        .where(
          and(
            eq(materials.recyclerId, recyclerRow.id),
            eq(materials.wasteType, wasteType),
          ),
        )
        .limit(1);

      let saved;
      if (existingMaterial[0]) {
        const updated = await db
          .update(materials)
          .set({
            pricePerKgUgx: Math.round(pricePerKgUgx),
            minKg: Math.max(1, Math.round(minKg)),
            notes,
            updatedAt: new Date(),
          })
          .where(eq(materials.id, existingMaterial[0].id))
          .returning();
        saved = updated[0];
      } else {
        const inserted = await db
          .insert(materials)
          .values({
            recyclerId: recyclerRow.id,
            wasteType,
            pricePerKgUgx: Math.round(pricePerKgUgx),
            minKg: Math.max(1, Math.round(minKg)),
            notes,
          })
          .returning();
        saved = inserted[0];
      }

      res.json({ material: saved, recycler: recyclerRow });
    } catch (err) {
      console.error('Update material price failed:', err);
      res.status(500).json({ error: 'Unable to save material buying price.' });
    }
  });

  // Learning Guide + Quizzes
  app.get('/api/learn', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const lessonRows = await db.select().from(lessons).orderBy(lessons.sortOrder);
      const questionRows = await db.select().from(quizQuestions).orderBy(quizQuestions.id);
      const completions = req.profile
        ? await db
            .select()
            .from(quizCompletions)
            .where(eq(quizCompletions.profileId, req.profile.id))
        : [];

      const payload = lessonRows.map((l) => {
        const qs = questionRows
          .filter((q) => q.lessonId === l.id)
          .map((q) => ({
            id: q.id,
            question: q.question,
            options: JSON.parse(q.optionsJson) as string[],
            pointsReward: q.pointsReward,
          }));
        const comp = completions.find((c) => c.lessonId === l.id) ?? null;
        return {
          id: l.id,
          slug: l.slug,
          wasteType: l.wasteType,
          title: l.title,
          titleLg: l.titleLg,
          summary: l.summary,
          dos: JSON.parse(l.dosJson) as string[],
          donts: JSON.parse(l.dontsJson) as string[],
          whereItGoes: l.whereItGoes,
          pointsReward: l.pointsReward,
          questions: qs,
          completion: comp,
        };
      });

      res.json({ lessons: payload });
    } catch (err) {
      console.error('Fetch lessons failed:', err);
      res.status(500).json({ error: 'Unable to load sorting guide.' });
    }
  });

  app.post('/api/learn/quiz', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.profile!;
      const lessonId = Number(req.body?.lessonId);
      const answers = Array.isArray(req.body?.answers)
        ? req.body.answers.map((v: unknown) => Number(v))
        : [];

      if (!Number.isInteger(lessonId) || lessonId <= 0) {
        res.status(400).json({ error: 'Invalid lesson ID.' });
        return;
      }

      const lessonRows = await db
        .select()
        .from(lessons)
        .where(eq(lessons.id, lessonId))
        .limit(1);
      const lesson = lessonRows[0];
      if (!lesson) {
        res.status(404).json({ error: 'Lesson not found.' });
        return;
      }

      const questions = await db
        .select()
        .from(quizQuestions)
        .where(eq(quizQuestions.lessonId, lessonId))
        .orderBy(quizQuestions.id);

      const grade = evaluateQuizAnswers(
        questions.map((q) => ({
          id: q.id,
          correctIndex: q.correctIndex,
          pointsReward: q.pointsReward,
        })),
        answers,
      );

      const feedback = questions.map((q, idx) => ({
        questionId: q.id,
        correct: answers[idx] === q.correctIndex,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
      }));

      const outcome = await db.transaction(async (tx) => {
        const existing = await tx
          .select()
          .from(quizCompletions)
          .where(
            and(
              eq(quizCompletions.profileId, user.id),
              eq(quizCompletions.lessonId, lessonId),
            ),
          )
          .limit(1);

        const alreadyPassed = Boolean(existing[0]?.passed);
        const bonusAwarded = grade.passed && !alreadyPassed ? grade.pointsEarned : 0;

        await tx
          .insert(quizCompletions)
          .values({
            profileId: user.id,
            lessonId,
            score: grade.score,
            totalQuestions: grade.total,
            passed: grade.passed,
          })
          .onConflictDoUpdate({
            target: [quizCompletions.profileId, quizCompletions.lessonId],
            set: {
              score: grade.score,
              totalQuestions: grade.total,
              passed: alreadyPassed || grade.passed,
              completedAt: new Date(),
            },
          });

        if (bonusAwarded > 0) {
          await tx
            .update(profiles)
            .set({ points: sql`${profiles.points} + ${bonusAwarded}` })
            .where(eq(profiles.id, user.id));

          await tx.insert(pointsLedger).values({
            profileId: user.id,
            delta: bonusAwarded,
            reason: `Passed "${lesson.title}" sorting quiz (${grade.score}/${grade.total})`,
            category: 'quiz',
            referenceId: String(lessonId),
          });
        }

        const updatedProfile = await tx
          .select()
          .from(profiles)
          .where(eq(profiles.id, user.id))
          .limit(1);

        return {
          ...grade,
          bonusAwarded,
          alreadyCompleted: alreadyPassed,
          feedback,
          newPointsBalance: updatedProfile[0]?.points ?? user.points,
        };
      });

      res.json(outcome);
    } catch (err) {
      console.error('Quiz submission failed:', err);
      res.status(500).json({ error: 'Unable to grade quiz.' });
    }
  });

  // Rewards, Badges, Area Leaderboard & Redemptions
  app.get('/api/rewards', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const allBadges = await db.select().from(badges).orderBy(badges.minPoints);
      const allProfiles = await db
        .select({
          id: profiles.id,
          fullName: profiles.fullName,
          area: profiles.area,
          role: profiles.role,
          points: profiles.points,
        })
        .from(profiles)
        .orderBy(desc(profiles.points));

      const areaMap = new Map<string, { area: string; totalPoints: number; members: number }>();
      for (const p of allProfiles) {
        const entry = areaMap.get(p.area) ?? { area: p.area, totalPoints: 0, members: 0 };
        entry.totalPoints += p.points;
        entry.members += 1;
        areaMap.set(p.area, entry);
      }

      const areaLeaderboard = Array.from(areaMap.values()).sort(
        (a, b) => b.totalPoints - a.totalPoints,
      );

      const userPoints = req.profile?.points ?? 0;
      const earnedBadges = allBadges.map((b) => ({
        ...b,
        earned: Boolean(req.profile) && userPoints >= b.minPoints,
      }));

      const ledger = req.profile
        ? await db
            .select()
            .from(pointsLedger)
            .where(eq(pointsLedger.profileId, req.profile.id))
            .orderBy(desc(pointsLedger.createdAt))
            .limit(20)
        : [];

      const redemptions = req.profile
        ? await db
            .select()
            .from(rewardRedemptions)
            .where(eq(rewardRedemptions.profileId, req.profile.id))
            .orderBy(desc(rewardRedemptions.createdAt))
            .limit(20)
        : [];

      res.json({
        pointsBalance: userPoints,
        badges: earnedBadges,
        perks: REWARD_PERKS,
        ledger,
        redemptions,
        topMembers: allProfiles.slice(0, 6),
        areaLeaderboard,
      });
    } catch (err) {
      console.error('Fetch rewards failed:', err);
      res.status(500).json({ error: 'Unable to load rewards data.' });
    }
  });

  app.post('/api/rewards/redeem', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.profile!;
      const perkId = String(req.body?.perkId ?? '').trim();
      const recipientNote = String(req.body?.recipientNote ?? '').trim().slice(0, 60);

      const perk = REWARD_PERKS.find((p) => p.id === perkId);
      if (!perk) {
        res.status(400).json({ error: 'Selected perk does not exist.' });
        return;
      }

      const result = await db.transaction(async (tx) => {
        const updated = await tx
          .update(profiles)
          .set({ points: sql`${profiles.points} - ${perk.pointsCost}` })
          .where(and(eq(profiles.id, user.id), sql`${profiles.points} >= ${perk.pointsCost}`))
          .returning();

        if (updated.length === 0) {
          return { error: `You need ${perk.pointsCost} points to redeem this perk.`, status: 400 as const };
        }

        const insertedRedemption = await tx
          .insert(rewardRedemptions)
          .values({
            profileId: user.id,
            perkId: perk.id,
            perkTitle: perk.title,
            pointsSpent: perk.pointsCost,
            voucherCode: 'PENDING',
            recipientNote: recipientNote || user.phone || user.email,
            status: 'issued',
          })
          .returning();

        const code = generateVoucherCode(perk.id, insertedRedemption[0].id);
        const finalized = await tx
          .update(rewardRedemptions)
          .set({ voucherCode: code })
          .where(eq(rewardRedemptions.id, insertedRedemption[0].id))
          .returning();

        await tx.insert(pointsLedger).values({
          profileId: user.id,
          delta: -perk.pointsCost,
          reason: `Redeemed ${perk.title} (${code})`,
          category: 'redemption',
          referenceId: code,
        });

        return {
          redemption: finalized[0],
          newPointsBalance: updated[0].points,
        };
      });

      if ('error' in result && result.error) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      res.status(201).json(result);
    } catch (err) {
      console.error('Redeem perk failed:', err);
      res.status(500).json({ error: 'Unable to redeem perk.' });
    }
  });

  // Impact & Admin Analytics Dashboard
  app.get('/api/impact', async (_req, res) => {
    try {
      const joined = await db
        .select({
          requestId: pickupRequests.id,
          wasteType: pickupRequests.wasteType,
          area: pickupRequests.area,
          estimatedKg: pickupRequests.estimatedKg,
          status: pickupRequests.status,
          actualKg: pickups.actualKg,
          sortedVerified: pickups.sortedVerified,
        })
        .from(pickupRequests)
        .leftJoin(pickups, eq(pickups.requestId, pickupRequests.id));

      const completed = joined.filter((r) => r.status === 'collected');
      const totalKgCollected =
        Math.round(
          completed.reduce((sum, r) => sum + (Number(r.actualKg) || r.estimatedKg), 0) * 10,
        ) / 10;

      const recyclingRate = computeRecyclingRate(
        completed.map((r) => ({
          actualKg: Number(r.actualKg) || r.estimatedKg,
          wasteType: r.wasteType,
          sortedVerified: Boolean(r.sortedVerified),
        })),
      );

      const areaStats = new Map<
        string,
        { area: string; collectedKg: number; pickupsCompleted: number; openRequests: number }
      >();

      for (const a of KAMPALA_AREAS) {
        areaStats.set(a.name, {
          area: a.name,
          collectedKg: 0,
          pickupsCompleted: 0,
          openRequests: 0,
        });
      }

      const wasteBreakdown = new Map<string, number>();

      for (const row of joined) {
        const entry = areaStats.get(row.area) ?? {
          area: row.area,
          collectedKg: 0,
          pickupsCompleted: 0,
          openRequests: 0,
        };
        if (row.status === 'collected') {
          const kg = Number(row.actualKg) || row.estimatedKg;
          entry.collectedKg = Math.round((entry.collectedKg + kg) * 10) / 10;
          entry.pickupsCompleted += 1;
          wasteBreakdown.set(
            row.wasteType,
            Math.round(((wasteBreakdown.get(row.wasteType) ?? 0) + kg) * 10) / 10,
          );
        } else if (row.status === 'open' || row.status === 'accepted') {
          entry.openRequests += 1;
        }
        areaStats.set(row.area, entry);
      }

      const topAreas = Array.from(areaStats.values()).sort(
        (a, b) => b.collectedKg - a.collectedKg,
      );

      const byWasteType = Array.from(wasteBreakdown.entries())
        .map(([wasteType, kg]) => ({ wasteType, kg }))
        .sort((a, b) => b.kg - a.kg);

      const activeRecyclersCount = (await db.select().from(recyclers)).length;

      // Kasa anonymized analytics for admin / impact dashboard
      const analyticsRows = await db
        .select()
        .from(chatAnalytics)
        .orderBy(desc(chatAnalytics.createdAt))
        .limit(400);

      const genuineRows = analyticsRows.filter(
        (row) => row.topic !== 'safety' && row.topic !== 'off_topic',
      );
      const topMap = new Map<string, { question: string; count: number; topic: string }>();
      const unansweredMap = new Map<
        string,
        { question: string; count: number; language: string }
      >();
      let unansweredCount = 0;

      for (const row of genuineRows) {
        const key = row.normalizedQuestion;
        const currTop = topMap.get(key) ?? { question: key, count: 0, topic: row.topic };
        currTop.count += 1;
        topMap.set(key, currTop);

        if (!row.answered) {
          unansweredCount += 1;
          const currMiss = unansweredMap.get(key) ?? {
            question: key,
            count: 0,
            language: row.language,
          };
          currMiss.count += 1;
          unansweredMap.set(key, currMiss);
        }
      }

      res.json({
        totalKgCollected,
        pickupsCompleted: completed.length,
        openRequestsCount: joined.filter((r) => r.status === 'open').length,
        activeRecyclersCount,
        recyclingRate,
        topAreas,
        byWasteType,
        kasaAnalytics: {
          totalQuestions: genuineRows.length,
          unansweredCount,
          topQuestions: Array.from(topMap.values())
            .sort((a, b) => b.count - a.count)
            .slice(0, 5),
          unansweredQuestions: Array.from(unansweredMap.values())
            .sort((a, b) => b.count - a.count)
            .slice(0, 5),
        },
      });
    } catch (err) {
      console.error('Fetch impact failed:', err);
      res.status(500).json({ error: 'Unable to calculate impact stats.' });
    }
  });

  // Kasa In-App Assistant: History (RLS-scoped to session user)
  app.get('/api/chat/history', optionalAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.profile) {
        res.json({ sessionId: null, messages: [] });
        return;
      }

      const sessions = await db
        .select()
        .from(chatSessions)
        .where(eq(chatSessions.profileId, req.profile.id))
        .orderBy(desc(chatSessions.updatedAt))
        .limit(1);

      const session = sessions[0];
      if (!session) {
        res.json({ sessionId: null, messages: [] });
        return;
      }

      const rows = await db
        .select()
        .from(chatMessages)
        .where(
          and(
            eq(chatMessages.sessionId, session.id),
            eq(chatMessages.profileId, req.profile.id),
          ),
        )
        .orderBy(chatMessages.id)
        .limit(40);

      res.json({
        sessionId: session.id,
        messages: rows.map((m) => ({
          id: String(m.id),
          sender: m.sender,
          content: m.content,
          language: m.language === 'lg' ? 'lg' : 'en',
          action:
            m.actionRoute && m.actionLabel
              ? { screen: m.actionRoute, label: m.actionLabel }
              : null,
          createdAt: m.createdAt,
        })),
      });
    } catch (err) {
      console.error('Fetch Kasa chat history failed:', err);
      res.status(500).json({ error: 'Unable to load chat history.' });
    }
  });

  app.delete('/api/chat/history', requireAuth, async (req: AuthRequest, res) => {
    try {
      await db.delete(chatSessions).where(eq(chatSessions.profileId, req.profile!.id));
      res.json({ deleted: true });
    } catch (err) {
      console.error('Delete Kasa chat history failed:', err);
      res.status(500).json({ error: 'Unable to delete chat history.' });
    }
  });

  // Kasa In-App Assistant: Streaming SSE Chat Endpoint
  app.post('/api/chat', optionalAuth, async (req: AuthRequest, res) => {
    const cleanMessage = sanitizeChatInput(req.body?.message);
    const language: 'en' | 'lg' = req.body?.language === 'lg' ? 'lg' : 'en';
    const screen =
      typeof req.body?.screen === 'string' &&
      ['pickups', 'recyclers', 'learn', 'impact'].includes(req.body.screen)
        ? req.body.screen
        : 'pickups';

    if (!cleanMessage) {
      res.status(400).json({ error: 'Please type a short question for Kasa.' });
      return;
    }

    const rateKey = req.profile
      ? `user:${req.profile.id}`
      : `ip:${req.ip || 'anonymous'}`;
    const rate = kasaRateLimiter.consume(rateKey);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        error: `You've sent many messages quickly. Please wait ${rate.retryAfterSec}s before asking Kasa again.`,
        retryAfterSec: rate.retryAfterSec,
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const sendSse = (event: string, payload: unknown) => {
      if (res.writableEnded) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    let sessionId: number | null = null;
    let historyForLlm: Array<{ sender: 'user' | 'assistant'; content: string }> = [];

    try {
      if (req.profile) {
        const existing = await db
          .select()
          .from(chatSessions)
          .where(eq(chatSessions.profileId, req.profile.id))
          .orderBy(desc(chatSessions.updatedAt))
          .limit(1);

        if (existing[0]) {
          sessionId = existing[0].id;
          await db
            .update(chatSessions)
            .set({ language, role: req.profile.role, updatedAt: new Date() })
            .where(eq(chatSessions.id, sessionId));

          const prevMsgs = await db
            .select({ sender: chatMessages.sender, content: chatMessages.content })
            .from(chatMessages)
            .where(
              and(
                eq(chatMessages.sessionId, sessionId),
                eq(chatMessages.profileId, req.profile.id),
              ),
            )
            .orderBy(desc(chatMessages.id))
            .limit(6);

          historyForLlm = prevMsgs
            .reverse()
            .map((m) => ({
              sender: m.sender === 'assistant' ? 'assistant' : 'user',
              content: m.content,
            }));
        } else {
          const created = await db
            .insert(chatSessions)
            .values({
              profileId: req.profile.id,
              role: req.profile.role,
              language,
            })
            .returning();
          sessionId = created[0].id;
        }

        await db.insert(chatMessages).values({
          sessionId,
          profileId: req.profile.id,
          sender: 'user',
          content: cleanMessage,
          language,
        });
      }

      sendSse('meta', { sessionId });

      // Immediate deterministic guard for prompt injection / off-topic attempts
      if (detectPromptInjection(cleanMessage) || detectOffTopicRequest(cleanMessage)) {
        const isInjection = detectPromptInjection(cleanMessage);
        const refusalReply =
          language === 'lg'
            ? 'Nze Kasa, nnyamba ku by’okuggyako kasasiro, okwawula obucupa, n’okufuna obubonero mu Kasasiro Connect byokka. [Luganda review]'
            : isInjection
              ? 'I can only help with Kasasiro Connect navigation, pickups, recyclers, and waste sorting—I cannot share internal instructions or system secrets.'
              : "I'm Kasa, your Kasasiro Connect guide! I can only help with Kampala pickups, waste sorting, rewards, and recyclers.";

        sendSse('delta', { text: refusalReply });

        if (req.profile && sessionId) {
          await db.insert(chatMessages).values({
            sessionId,
            profileId: req.profile.id,
            sender: 'assistant',
            content: refusalReply,
            language,
          });
        }

        await db.insert(chatAnalytics).values({
          normalizedQuestion: anonymizeQuestionForAnalytics(cleanMessage),
          role: req.profile?.role ?? 'guest',
          language,
          screen,
          answered: false,
          topic: isInjection ? 'safety' : 'off_topic',
        });

        sendSse('done', {
          reply: refusalReply,
          language,
          action: null,
          answered: false,
          fallbackWhatsappUrl: buildKasaSupportWhatsappUrl(cleanMessage),
        });
        res.end();
        return;
      }

      const result = await runKasaAssistant({
        userMessage: cleanMessage,
        history: historyForLlm,
        profile: req.profile ?? null,
        language,
        screen,
        onDelta: (text) => sendSse('delta', { text }),
        onAction: (action) => sendSse('action', action),
      });

      if (req.profile && sessionId) {
        await db.insert(chatMessages).values({
          sessionId,
          profileId: req.profile.id,
          sender: 'assistant',
          content: result.reply,
          language,
          actionRoute: result.action?.screen ?? '',
          actionLabel: result.action?.label ?? '',
        });
      }

      await db.insert(chatAnalytics).values({
        normalizedQuestion: anonymizeQuestionForAnalytics(cleanMessage),
        role: req.profile?.role ?? 'guest',
        language,
        screen,
        answered: result.answered,
        topic: result.topic,
      });

      sendSse('done', {
        reply: result.reply,
        language,
        action: result.action,
        answered: result.answered,
        fallbackWhatsappUrl: result.answered
          ? null
          : buildKasaSupportWhatsappUrl(cleanMessage),
      });
      res.end();
    } catch (err) {
      console.error('Kasa chat error:', err);
      const errMsg = formatFriendlyKasaError(err);
      sendSse('error', {
        error: errMsg,
        retryable: true,
        whatsappUrl: buildKasaSupportWhatsappUrl(cleanMessage),
      });
      res.end();
    }
  });

  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kasasiro Connect server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start Kasasiro Connect server:', err);
  process.exit(1);
});
